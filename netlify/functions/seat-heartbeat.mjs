import { createClient } from '@supabase/supabase-js';
const reply=(status,body)=>({statusCode:status,headers:{'content-type':'application/json','cache-control':'no-store'},body:JSON.stringify(body)});
export async function handler(event){
 if(event.httpMethod!=='POST')return reply(405,{error:'method_not_allowed'});
 try{
  const auth=event.headers.authorization||event.headers.Authorization||'';
  if(!auth.startsWith('Bearer '))return reply(401,{error:'missing_session'});
  const sb=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}});
  const {data:{user},error}=await sb.auth.getUser(auth.slice(7));
  if(error||!user)return reply(401,{error:'invalid_session'});
  const body=JSON.parse(event.body||'{}'); const roomId=body.roomId;
  if(!/^[0-9a-f-]{36}$/i.test(String(roomId||'')))return reply(400,{error:'invalid_room'});
  const {data:profile}=await sb.from('profiles').select('approval_status').eq('id',user.id).single();
  if(profile?.approval_status!=='approved')return reply(403,{error:'account_not_approved'});
  const {data:claimed,error:claimError}=await sb.rpc('claim_room_seat',{p_room:roomId,p_user:user.id});
  if(claimError)return reply(403,{error:claimError.message});
  if(claimed!==true)return reply(409,{error:'global_capacity_reached'});
  return reply(200,{ok:true});
 }catch{return reply(500,{error:'server_error'});}
}