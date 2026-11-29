import * as ImageManipulator from "expo-image-manipulator";
import type { ImagePickerAsset } from "expo-image-picker";
import {imageUploadPayload} from "./imagePayload";
export async function prepareImageUpload(asset:ImagePickerAsset){
  const context=ImageManipulator.ImageManipulator.manipulate(asset.uri);
  if(Math.max(asset.width,asset.height)>1600)context.resize(asset.width>=asset.height?{width:1600}:{height:1600});
  const rendered=await context.renderAsync();
  const jpeg=await rendered.saveAsync({format:ImageManipulator.SaveFormat.JPEG,compress:0.8,base64:true});
  return imageUploadPayload(jpeg.base64,asset.fileName);
}
