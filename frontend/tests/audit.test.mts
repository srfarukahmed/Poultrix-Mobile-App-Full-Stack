import test from "node:test";
import assert from "node:assert/strict";
import {allowedApiUrl} from "../src/services/apiPolicy.ts";
import {imageUploadPayload} from "../src/services/imagePayload.ts";
test("release APK requires HTTPS and preview HTTP is confined to private IPv4 addresses",()=>{
  assert.equal(allowedApiUrl("https://api.example.com/api/v1",false,false),true);
  assert.equal(allowedApiUrl("http://192.168.0.244:5000/api/v1",false,true),true);
  for(const address of ["http://example.com/api/v1","http://8.8.8.8/api/v1","http://169.254.169.254/api/v1","https://user:password@example.com/api/v1","javascript:alert(1)","file:///private"])
    assert.equal(allowedApiUrl(address,false,true),false,address);
  assert.equal(allowedApiUrl("http://192.168.0.244:5000/api/v1",false,false),false);
  assert.equal(allowedApiUrl("http://localhost:5120/api/v1",true,false),true);
  assert.equal(allowedApiUrl("http://localhost:5000/api/v1",false,true),false);
});
test("converted JPEG payloads have a required filename, correct MIME and exact bytes",()=>{
  const base64=Buffer.from([255,216,255,224,0,16,255,217]).toString("base64");
  const payload=imageUploadPayload(base64,null);
  assert.equal(payload.fileName,"Poultrix-photo.jpg");assert.equal(payload.mimeType,"image/jpeg");assert.equal(payload.base64,base64);
  assert.match(imageUploadPayload(base64,"camera-image.HEIC").fileName,/\.jpg$/);
  assert.ok(imageUploadPayload(base64,"x".repeat(500)+".png").fileName.length<=200);
});
test("missing, malformed, non-JPEG or oversized uploads fail before a server request",()=>{
  for(const base64 of [undefined,"",Buffer.from("not jpeg").toString("base64"),"/9j/!!!!","/9j/"+"A".repeat(7_000_000)])
    assert.throws(()=>imageUploadPayload(base64),/smaller image/);
});
