package org.tutorda.fieldforce;
import org.json.*;
import android.content.Context;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
final class Api {
 static final class Failure extends Exception {final int code;Failure(int c,String m){super(m);code=c;}}
 private final Vault v;Api(Context c){v=new Vault(c);}
 static String validBase(String s) throws Exception {URI u=new URI(s.trim());boolean local=BuildConfig.DEBUG&&"http".equals(u.getScheme())&&("127.0.0.1".equals(u.getHost())||"localhost".equals(u.getHost()));if(!local&&!"https".equals(u.getScheme()))throw new Exception("Use HTTPS or 127.0.0.1 debug connection");if(u.getHost()==null||u.getUserInfo()!=null||u.getQuery()!=null||u.getFragment()!=null||(u.getPath()!=null&&!u.getPath().isEmpty()&&!u.getPath().equals("/")))throw new Exception("Enter server origin only");return s.trim().replaceAll("/+$","");}
 JSONObject obj(String path,String method,JSONObject body) throws Exception {return new JSONObject(call(path,method,body));}
 JSONArray array(String path) throws Exception {return new JSONArray(call(path,"GET",null));}
 private String call(String path,String method,JSONObject body) throws Exception {String base=validBase(v.get("base","http://127.0.0.1:8787"));HttpURLConnection http=(HttpURLConnection)new URL(base+path).openConnection();try{http.setInstanceFollowRedirects(false);http.setConnectTimeout(10000);http.setReadTimeout(15000);http.setRequestMethod(method);String token=v.get("token","");if(!token.isEmpty())http.setRequestProperty("Authorization","Bearer "+token);if(body!=null){http.setDoOutput(true);http.setRequestProperty("Content-Type","application/json");try(OutputStream os=http.getOutputStream()){os.write(body.toString().getBytes(StandardCharsets.UTF_8));}}int code=http.getResponseCode();InputStream input=code>=200&&code<300?http.getInputStream():http.getErrorStream();String text="";if(input!=null){try(InputStream in=input;ByteArrayOutputStream out=new ByteArrayOutputStream()){byte[] buf=new byte[4096];int n;while((n=in.read(buf))!=-1){out.write(buf,0,n);if(out.size()>2_000_000)throw new Exception("Response too large");}text=out.toString("UTF-8");}}if(code<200||code>=300){String error="Server request failed ("+code+")";try{error=new JSONObject(text).optString("error",error);}catch(Exception ignored){}throw new Failure(code,error);}return text;}finally{http.disconnect();}}
 static JSONObject data(Object... pairs){JSONObject o=new JSONObject();try{for(int i=0;i<pairs.length;i+=2)o.put((String)pairs[i],pairs[i+1]);return o;}catch(JSONException e){throw new IllegalArgumentException(e);}}
}
