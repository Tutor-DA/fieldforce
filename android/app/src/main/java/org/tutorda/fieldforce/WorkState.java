package org.tutorda.fieldforce;
import android.content.Context;
import android.os.SystemClock;
import android.provider.Settings;
import org.json.*;
import java.util.*;
final class WorkState {
 private static final Object LOCK=new Object();
 private final Vault v;private final Api api;private final Context app;
 WorkState(Context c){app=c.getApplicationContext();v=new Vault(c);api=new Api(c);}
 // Work times follow the server clock, because the phone clock can be wrong or changed during a shift.
 private int boot(){return Settings.Global.getInt(app.getContentResolver(),Settings.Global.BOOT_COUNT,-1);}
 private void calibrate(long server){if(server>0)v.put("clock",Api.data("boot",boot(),"base",server-SystemClock.elapsedRealtime(),"offset",server-System.currentTimeMillis()).toString());}
 private JSONObject clock(){try{return new JSONObject(v.get("clock","{}"));}catch(JSONException e){return new JSONObject();}}
 long now(){JSONObject c=clock();if(!c.has("base"))return System.currentTimeMillis();return c.optInt("boot",-2)==boot()&&boot()!=-1?c.optLong("base")+SystemClock.elapsedRealtime():System.currentTimeMillis()+c.optLong("offset");}
 JSONObject shift(){try{return new JSONObject(v.get("shift","{}"));}catch(JSONException e){return new JSONObject();}}
 boolean active(){JSONObject s=shift();return s.has("id")&&s.optLong("deadline")>now()&&v.get("end","").isEmpty();}
 // During a break nothing is recorded; the shift stays open.
 boolean paused(){synchronized(LOCK){return eventState().optBoolean("paused");}}
 String shiftId(){return shift().optString("id","");}
 void start(JSONObject s,long serverNow){synchronized(LOCK){if(!shiftId().isEmpty())throw new IllegalStateException("Sync previous shift before starting again");calibrate(serverNow);v.put("shift",s.toString());v.remove("end");v.put("queue","[]");v.put("eventState","{\"events\":[],\"open\":\"\"}");}}
 void end(){synchronized(LOCK){JSONObject s=shift();if(s.has("id")&&v.get("end","").isEmpty())v.put("end",Long.toString(Math.max(s.optLong("start"),Math.min(now(),s.optLong("deadline")))));}}
 int pending(){synchronized(LOCK){return queue().length();}}
 private JSONArray queue(){try{return new JSONArray(v.get("queue","[]"));}catch(JSONException e){throw new IllegalStateException("Queue unreadable",e);}}
 void add(double lat,double lon,float accuracy,long when)throws Exception{synchronized(LOCK){if(!active()||paused())return;JSONObject s=shift();if(when<s.optLong("start")||when>s.optLong("deadline")||when>now()+1000||accuracy<=0||accuracy>5000)return;
 JSONArray a=queue();if(a.length()>=5000)throw new Exception("Location queue full. Sync before tracking resumes.");if(a.length()>0){JSONObject p=a.getJSONObject(a.length()-1);if(when-p.getLong("t")<20000)return;}a.put(Api.data("id",UUID.randomUUID().toString(),"t",when,"lat",lat,"lon",lon,"accuracy",accuracy));v.put("queue",a.toString());}}
 JSONObject eventState(){try{return new JSONObject(v.get("eventState","{\"events\":[],\"open\":\"\"}"));}catch(JSONException e){throw new IllegalStateException("Work event queue unreadable",e);}}
 int pendingEvents(){synchronized(LOCK){return eventState().optJSONArray("events").length();}}
 String openVisit(){synchronized(LOCK){return eventState().optString("open","");}}
 void record(String kind,JSONObject payload)throws Exception {synchronized(LOCK){if(!active())throw new Exception("Start Work first.");JSONObject e=eventState();JSONArray a=e.getJSONArray("events");if(a.length()>=1000)throw new Exception("Work event queue full. Sync before adding more.");String cid=payload.optString("customerId"),open=e.optString("open");boolean rest=e.optBoolean("paused");if(rest&&(kind.equals("arrive")||kind.equals("depart")))throw new Exception("End your break first.");if(kind.equals("pause")&&rest||kind.equals("resume")&&!rest)return;if(kind.equals("arrive")&&!open.isEmpty())throw new Exception("Check out of the existing visit first.");if(kind.equals("depart")&&!open.equals(cid))throw new Exception("No corresponding active visit.");long when=Math.max(now(),Math.max(shift().optLong("start"),e.optLong("last")));if(when>shift().optLong("deadline"))throw new Exception("Shift expired");a.put(Api.data("id",UUID.randomUUID().toString(),"t",when,"kind",kind,"payload",payload));e.put("last",when);if(kind.equals("arrive"))e.put("open",cid);if(kind.equals("pause")||kind.equals("resume"))e.put("paused",kind.equals("pause"));if(kind.equals("depart"))e.put("open","");v.put("eventState",e.toString());}}
 private void syncEvents(String id)throws Exception {while(true){JSONArray batch=new JSONArray();synchronized(LOCK){JSONArray all=eventState().getJSONArray("events");for(int i=0;i<Math.min(all.length(),100);i++)batch.put(all.getJSONObject(i));}if(batch.length()==0)return;JSONArray accepted=api.obj("/api/shifts/"+id+"/events","POST",Api.data("events",batch)).getJSONArray("accepted");HashSet<String> ids=new HashSet<>();for(int i=0;i<accepted.length();i++)ids.add(accepted.getString(i));if(ids.size()!=batch.length())throw new Exception("Incomplete work-event acknowledgment");synchronized(LOCK){JSONObject state=eventState();JSONArray all=state.getJSONArray("events"),next=new JSONArray();for(int i=0;i<all.length();i++){JSONObject row=all.getJSONObject(i);if(!ids.contains(row.getString("id")))next.put(row);}state.put("events",next);v.put("eventState",state.toString());}}}
 // Serialize network flushes to prevent token/queue races; point collection does not need to wait for network.
 private static final Object SYNC_LOCK=new Object();
 void sync() throws Exception {synchronized(SYNC_LOCK){String id=shiftId();if(id.isEmpty())return;while(true){JSONArray batch=new JSONArray();synchronized(LOCK){JSONArray all=queue();for(int i=0;i<Math.min(all.length(),100);i++)batch.put(all.getJSONObject(i));}if(batch.length()==0)break;JSONObject answer=api.obj("/api/shifts/"+id+"/points","POST",Api.data("points",batch));synchronized(LOCK){JSONObject c=clock();if(c.has("boot")&&c.optInt("boot")!=boot())calibrate(answer.optLong("now"));}JSONArray accepted=answer.getJSONArray("accepted");HashSet<String> ids=new HashSet<>();for(int i=0;i<accepted.length();i++)ids.add(accepted.getString(i));if(ids.size()!=batch.length())throw new Exception("Incomplete server acknowledgment");synchronized(LOCK){JSONArray all=queue(),next=new JSONArray();for(int i=0;i<all.length();i++){JSONObject row=all.getJSONObject(i);if(!ids.contains(row.getString("id")))next.put(row);}v.put("queue",next.toString());}}
 syncEvents(id);synchronized(LOCK){if(!active()&&v.get("end","").isEmpty())end();}
 String end=v.get("end","");if(!end.isEmpty()){api.obj("/api/shifts/"+id+"/end","POST",Api.data("time",Long.parseLong(end)));synchronized(LOCK){v.remove("shift");v.remove("end");v.put("queue","[]");v.remove("eventState");v.put("eventState","{\"events\":[],\"open\":\"\"}");}}}}
 void clear(){synchronized(LOCK){if(!shiftId().isEmpty())throw new IllegalStateException("End and sync your shift before sign out");v.remove("token");v.remove("user");v.remove("customers");v.remove("products");v.remove("plans");}}
}
