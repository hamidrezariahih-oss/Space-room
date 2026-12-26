import { createClient } from '@supabase/supabase-js';
import { AccessToken } from 'livekit-server-sdk';
const headers={'content-type':'application/json','cache-control':'no-store'};
const reply=(status,body)=>({statusCode:status,headers,body:JSON.stringify(body)});
export async function handler(event){
 if(event.httpMethod!=='POST')return reply(405,{error:'method_not_allowed'});
 try{
  const auth=event.headers.authorization||event.headers.Authorization||'';
  if(!auth.startsWith('Bearer '))return reply(401,{error:'missing_session'});
  const sb=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}});
  const {data:{user},error:userErr}=await sb.auth.getUser(auth.slice(7));
  if(userErr||!user)return reply(401,{error:'invalid_session'});
  const roomId=String(JSON.parse(event.body||'{}').roomId||'');
  if(!/^[0-9a-f-]{36}$/i.test(roomId))return reply(400,{error:'invalid_room'});
  const {data:profile,error:pErr}=await sb.from('profiles').select('approval_status,display_name').eq('id',user.id).single();
  if(pErr||profile?.approval_status!=='approved')return reply(403,{error:'account_not_approved'});
  const {data:room,error:rErr}=await sb.from('rooms').select('id,is_active').eq('id',roomId).single();
  if(rErr||!room?.is_active)return reply(404,{error:'room_not_found'});
  const {data:claimed,error:cErr}=await sb.rpc('claim_room_seat',{p_room:roomId,p_user:user.id});
  if(cErr)return reply(403,{error:cErr.message});
  if(claimed!==true)return reply(409,{error:'global_capacity_reached'});
  const at=new AccessToken(process.env.LIVEKIT_API_KEY,process.env.LIVEKIT_API_SECRET,{identity:user.id,name:profile.display_name||user.email||'Member',ttl:'10m'});
  at.addGrant({roomJoin:true,room:roomId,canPublish:true,canSubscribe:true,canPublishData:true});
  return reply(200,{serverUrl:process.env.LIVEKIT_URL,token:await at.toJwt()});
 }catch{return reply(500,{error:'server_error'});}
}