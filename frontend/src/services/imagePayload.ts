export function imageUploadPayload(base64:string | undefined,fileName?:string | null){
  if(!base64 || !base64.startsWith("/9j/") || !/^[A-Za-z0-9+/]*={0,2}$/.test(base64) || base64.length%4 || base64.length>7_000_000 || Math.floor(base64.length/4)*3-(base64.endsWith("==")?2:base64.endsWith("=")?1:0)>5*1024*1024)throw Error("Image upload failed. Try a smaller image.");
  const name=(fileName || "Poultrix-photo").replace(/\.[^.]*$/,"").replace(/[^a-zA-Z0-9_-]/g,"-").slice(0,150) || "Poultrix-photo";
  return {base64,mimeType:"image/jpeg" as const,fileName:`${name}.jpg`};
}
