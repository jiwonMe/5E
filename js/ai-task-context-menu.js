export { createTaskContextMenu } from './generated/editors.js?v=1.7.0-four-session-integration';

export function copyTaskImage(dataUrl) {
  if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') throw new Error('이 브라우저에서 이미지 클립보드 복사를 사용할 수 없습니다.');
  const png = (async () => {
    // Resolve visible pixels inside the ClipboardItem promise, so write() still
    // starts synchronously in Safari's trusted click. Unsupported browsers never
    // start asynchronous preparation or leave its rejection unhandled.
    const image = new Image();image.src=await (typeof dataUrl === 'function' ? dataUrl() : dataUrl);await image.decode();
    const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
    canvas.getContext('2d').drawImage(image,0,0);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    if(!blob)throw new Error('클립보드 이미지를 만들지 못했습니다.');return blob;
  })();
  // WebKit can replace the preparation failure with a generic AbortError.
  // Retain its retry guidance, without delaying an early clipboard denial.
  let preparationError;
  png.catch(error=>{preparationError=error;});
  return navigator.clipboard.write([new ClipboardItem({'image/png':png})])
    .catch(error=>{throw preparationError || error;});
}
