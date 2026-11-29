import { randomBytes, randomUUID } from "node:crypto";
import { OAuth2Client } from "google-auth-library";
import { z } from "zod";
import type { Config } from "../../config.js";
import { Accounts, GoogleChallenges, Meta } from "../../db/models.js";
import { transaction } from "../../db/connection.js";
import { assert, HttpError } from "../../lib/errors.js";
import { hashPassword, tokenHash, verifyPassword } from "../../lib/passwords.js";
import { AuthService } from "./service.js";

export interface GoogleIdentity { sub:string; email:string; emailVerified:boolean; name:string; nonce:string }
export type GoogleVerifier = (token:string,audiences:string[])=>Promise<GoogleIdentity>;
const client = new OAuth2Client({transporterOptions:{timeout:10000}});
export const verifyGoogleToken: GoogleVerifier = async (idToken,audience) => {
  try {
    const payload=(await client.verifyIdToken({idToken,audience})).getPayload();
    assert(payload?.sub && payload.email && payload.email_verified,"Google identity is not verified.",401);
    return {sub:payload.sub,email:payload.email.toLowerCase(),emailVerified:payload.email_verified===true,name:payload.name || payload.email.split("@")[0],nonce:String((payload as unknown as {nonce?:string}).nonce || "")};
  } catch { throw new HttpError(401,"INVALID_GOOGLE_TOKEN","Google sign-in could not be verified."); }
};
const proofSchema=z.object({idToken:z.string().min(100).max(12000),challengeId:z.uuid()});
export class GoogleAuthService {
  constructor(private config:Config,private auth:AuthService,private verify:GoogleVerifier=verifyGoogleToken){}
  private enabled(){ if(!this.config.googleClientIds.length) throw new HttpError(503,"GOOGLE_NOT_CONFIGURED","Google sign-in is not configured yet."); }
  async challenge(){
    this.enabled();const nonce=randomBytes(32).toString("hex"),challengeId=randomUUID();
    await GoogleChallenges.create({_id:challengeId,nonceHash:tokenHash(nonce),expiresAt:new Date(Date.now()+300000)});
    return {nonce,challengeId};
  }
  private async identity(token:string){
    this.enabled(); const identity=await this.verify(token,this.config.googleClientIds);
    assert(identity.emailVerified && identity.sub && /^\S+@\S+\.\S+$/.test(identity.email) && /^[a-f0-9]{64}$/.test(identity.nonce),"Google identity is not verified.",401);
    return identity;
  }
  async login(input:unknown){
    const body=proofSchema.extend({role:z.enum(["Farmer","Seller","Buyer"]).optional()}).strict().parse(input);
    const identity=await this.identity(body.idToken);
    const randomHash=await hashPassword(randomBytes(48).toString("hex"));
    return transaction(async session=>{
      const challenge=await GoogleChallenges.findOneAndDelete({_id:body.challengeId,nonceHash:tokenHash(identity.nonce),expiresAt:{$gt:new Date()}},{session});
      assert(challenge,"Google sign-in expired. Please try again.",401);
      let account=await Accounts.findOne({googleSub:identity.sub}).select("+authVersion +googleSub").session(session).lean();
      if(!account){
        const existing=await Accounts.findOne({email:identity.email.toLowerCase()}).session(session).lean();
        if(existing)throw new HttpError(409,"GOOGLE_LINK_REQUIRED","Sign in with your password and connect Google from your profile first.");
        if(!body.role)throw new HttpError(422,"GOOGLE_ROLE_REQUIRED","Create an account and choose Farmer, Seller or Buyer first.");
        const [created]=await Accounts.create([{_id:randomUUID(),name:identity.name.slice(0,100),email:identity.email.toLowerCase(),role:body.role,passwordHash:randomHash,googleSub:identity.sub,googleOnly:true,googleConnected:true,status:"Active",verification:"Pending"}],{session});
        account=created.toObject();
        await Meta.updateOne({_id:"global"},{$inc:{revision:1}},{session});
      }
      assert(account.status==="Active","Account access is suspended.",403);
      return this.auth.issue(account,session);
    });
  }
  async link(accountId:string,input:unknown){
    const body=proofSchema.extend({currentPassword:z.string().min(1).max(128)}).strict().parse(input);
    const identity=await this.identity(body.idToken);
    const current=await Accounts.findById(accountId).select("+passwordHash").lean();
    assert(current && await verifyPassword(body.currentPassword,current.passwordHash),"Current password is incorrect.",401);
    assert(current.email.toLowerCase()===identity.email.toLowerCase(),"Choose the Google account with your Poultrix email address.",422);
    await transaction(async session=>{
      const challenge=await GoogleChallenges.findOneAndDelete({_id:body.challengeId,nonceHash:tokenHash(identity.nonce),expiresAt:{$gt:new Date()}},{session});
      assert(challenge,"Google sign-in expired. Please try again.",401);
      const account=await Accounts.findById(accountId).select("+passwordHash +googleSub").session(session).lean();
      assert(account?.status==="Active" && account.passwordHash===current.passwordHash,"Credentials changed. Sign in again.",401);
      assert(!account.googleSub || account.googleSub===identity.sub,"Another Google account is already connected.",409);
      const other=await Accounts.findOne({googleSub:identity.sub,_id:{$ne:accountId}}).session(session).lean();
      assert(!other,"This Google account is already connected.",409);
      await Accounts.updateOne({_id:accountId},{$set:{googleSub:identity.sub,googleConnected:true}},{session});
    });
  }
}

