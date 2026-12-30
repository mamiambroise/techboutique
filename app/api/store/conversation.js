export function chatType(data){
 const header=new TextDecoder().decode(data.slice(0,12))
 if(data[0]===255&&data[1]===216&&data[2]===255)return 'jpg'
 if(data[0]===137&&header.slice(1,4)==='PNG')return 'png'
 if(header.startsWith('%PDF-'))return 'pdf'
 if(header.startsWith('RIFF')&&header.slice(8,12)==='WEBP')return 'webp'
 if(header.startsWith('RIFF')&&header.slice(8,12)==='WAVE')return 'wav'
 if(header.startsWith('OggS'))return 'ogg'
 if(header.startsWith('ID3')||data[0]===255&&(data[1]&224)===224)return 'mp3'
 if(data[0]===26&&data[1]===69&&data[2]===223&&data[3]===163)return 'webm'
 if(header.slice(4,8)==='ftyp')return 'm4a'
 return ''
}
export async function chatFile(env,key){
 const file=await env.BUCKET.get('media/'+key)
 if(!file)return new Response(null,{status:404})
 const ext=key.split('.').at(-1)
 const audio={mp3:'audio/mpeg',m4a:'audio/mp4',webm:'audio/webm',ogg:'audio/ogg',wav:'audio/wav'}[ext]
 return new Response(file.body,{headers:{'Cache-Control':'private, no-store','Content-Type':audio||'application/octet-stream','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox",'Content-Disposition':(audio?'inline':'attachment')+'; filename="message.'+ext+'"'}})
}
