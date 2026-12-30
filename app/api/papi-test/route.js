import {env} from 'cloudflare:workers'
import {getChatGPTUser} from '../../chatgpt-auth'
import {lab} from './lab.js'
export const dynamic='force-dynamic'
async function handle(req){
  try{return await lab(req,env,getChatGPTUser,fetch)}
  catch{return new Response('Test suspendu. Vérifiez le statut du paiement.',{status:503,headers:{'Cache-Control':'no-store'}})}
}
export function GET(req){return handle(req)}
export function POST(req){return handle(req)}
