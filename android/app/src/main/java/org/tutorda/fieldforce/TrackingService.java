package org.tutorda.fieldforce;
import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.location.*;
import android.os.*;
import java.util.concurrent.*;
public final class TrackingService extends Service implements LocationListener {
 private static final String CHANNEL="fieldforce_tracking";private static final int ID=421;
 private LocationManager lm;private WorkState state;private final ScheduledExecutorService worker=Executors.newSingleThreadScheduledExecutor();private final Handler handler=new Handler(Looper.getMainLooper());public static volatile boolean sharing=false;private boolean running=false;private long lastSample=0;
 @Override public void onCreate(){super.onCreate();state=new WorkState(this);lm=(LocationManager)getSystemService(LOCATION_SERVICE);NotificationManager nm=getSystemService(NotificationManager.class);nm.createNotificationChannel(new NotificationChannel(CHANNEL,"Work shift location sharing",NotificationManager.IMPORTANCE_LOW));}
 private Notification notification(String txt){Intent open=new Intent(this,MainActivity.class);PendingIntent pi=PendingIntent.getActivity(this,0,open,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);Intent end=new Intent(this,TrackingService.class).setAction("END");PendingIntent stop=PendingIntent.getService(this,1,end,PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);return new Notification.Builder(this,CHANNEL).setSmallIcon(org.tutorda.fieldforce.R.drawable.i_pin).setContentTitle(getString(org.tutorda.fieldforce.R.string.app_name)+" • work location sharing").setContentText(txt).setVisibility(Notification.VISIBILITY_PRIVATE).setOngoing(true).setContentIntent(pi).addAction(new Notification.Action.Builder(null,"End Work",stop).build()).build();}
 private void tell(String text){if(running)status(text);}
 private void status(String text){getSystemService(NotificationManager.class).notify(ID,notification(text));}
 @Override public int onStartCommand(Intent intent,int flags,int startId){
 if(intent!=null&&"END".equals(intent.getAction())){endLocally();return START_NOT_STICKY;}
 if(state.active()&&state.paused()){stopSelf();return START_NOT_STICKY;}
 if(!state.active()||checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)!=PackageManager.PERMISSION_GRANTED&&checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)!=PackageManager.PERMISSION_GRANTED||!getSystemService(NotificationManager.class).areNotificationsEnabled()){state.end();stopSelf();return START_NOT_STICKY;}
 if(running)return START_NOT_STICKY;running=true;sharing=true;
 try{startForeground(ID,notification("Tracking only during your active work shift"));}catch(Exception e){endLocally();return START_NOT_STICKY;}
 try{if(checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED&&lm.getAllProviders().contains(LocationManager.GPS_PROVIDER))lm.requestLocationUpdates(LocationManager.GPS_PROVIDER,30000,0,this);
  // No minimum distance: someone standing in a shop must stay visible and count as a stop.
 // Ask also when a provider is off now, so recording starts as soon as the person turns location on.
 if(lm.getAllProviders().contains(LocationManager.NETWORK_PROVIDER))lm.requestLocationUpdates(LocationManager.NETWORK_PROVIDER,60000,0,this);
 }catch(SecurityException ex){endLocally();return START_NOT_STICKY;}
 worker.scheduleWithFixedDelay(()->{try{if(!state.active()){handler.post(this::endLocally);return;}state.sync();boolean located=(Build.VERSION.SDK_INT<28||lm.isLocationEnabled());handler.post(()->tell(located?"Work tracking active • last sync successful":"Phone location is off • turn it on to record your route"));}catch(Api.Failure e){if(e.code==401||e.code==403){handler.post(this::endLocally);}else handler.post(()->tell("Sync pending • open "+getString(org.tutorda.fieldforce.R.string.app_name)+" for details"));}catch(Exception e){handler.post(()->tell("Offline • recorded work data queued"));}},0,30,TimeUnit.SECONDS);
 return START_NOT_STICKY;}
 @Override public void onLocationChanged(Location location){if(!running)return;try{if(!state.active()){endLocally();return;}long tick=SystemClock.elapsedRealtime();if(lastSample!=0&&tick-lastSample<20000)return;lastSample=tick;long age=Math.max(0,tick-location.getElapsedRealtimeNanos()/1000000);state.add(location.getLatitude(),location.getLongitude(),location.hasAccuracy()?location.getAccuracy():1000,state.now()-age);}catch(Exception e){status("Tracking stopped; sync required.");endLocally();}}
 private void endLocally(){if(!running&&!state.active()){stopSelf();return;}running=false;sharing=false;try{lm.removeUpdates(this);}catch(Exception ignored){}state.end();new Thread(()->{try{state.sync();}catch(Exception ignored){}},"fieldforce-end-sync").start();stopForeground(STOP_FOREGROUND_REMOVE);stopSelf();}
 @Override public void onProviderDisabled(String p){status("Location provider unavailable; route may have gaps");}
 @Override public void onDestroy(){running=false;sharing=false;if(lm!=null)lm.removeUpdates(this);worker.shutdownNow();handler.removeCallbacksAndMessages(null);super.onDestroy();}
 @Override public IBinder onBind(Intent i){return null;}
}
