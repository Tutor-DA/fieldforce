package org.tutorda.fieldforce;
import android.app.*;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.view.*;
import android.view.inputmethod.InputMethodManager;
import android.widget.*;

/** A panel that slides up from the bottom: forms, choices and confirmations. */
final class Sheet {
 final LinearLayout body;private final Ui ui;private final Dialog dialog;private final LinearLayout panel,footer;private final TextView error;private LinearLayout main;private String mainLabel;private boolean closing;
 Sheet(Activity a,Ui ui,String title,String detail){this.ui=ui;dialog=new Dialog(a,R.style.SheetTheme);
  FrameLayout screen=new FrameLayout(a);View outside=new View(a);outside.setContentDescription("Close");outside.setOnClickListener(v->close());screen.addView(outside,new FrameLayout.LayoutParams(-1,-1));
  panel=ui.column();GradientDrawable bg=ui.shape(Ui.BG,0);float r=ui.dp(28);bg.setCornerRadii(new float[]{r,r,r,r,0,0,0,0});panel.setBackground(bg);panel.setClickable(true);
  View handle=new View(a);handle.setBackground(ui.shape(0xffc6d2c8,3));LinearLayout.LayoutParams hp=new LinearLayout.LayoutParams(ui.dp(40),ui.dp(5));hp.gravity=Gravity.CENTER_HORIZONTAL;hp.topMargin=ui.dp(10);panel.addView(handle,hp);
  LinearLayout head=ui.row();head.setPadding(ui.dp(22),ui.dp(10),ui.dp(12),0);TextView t=ui.text(title,20,Ui.INK,Ui.SEMI);if(Build.VERSION.SDK_INT>=28)t.setAccessibilityHeading(true);head.addView(t,Ui.fill());head.addView(ui.round(R.drawable.i_close,"Close",0,Ui.MUTED,this::close));panel.addView(head,Ui.wide());
  ScrollView scroll=new ScrollView(a);scroll.setClipToPadding(false);body=ui.column();body.setPadding(ui.dp(22),0,ui.dp(22),ui.dp(14));scroll.addView(body);if(detail!=null&&!detail.isEmpty())body.addView(ui.text(detail,14,Ui.MUTED,Ui.REGULAR),ui.wide(2));panel.addView(scroll,new LinearLayout.LayoutParams(-1,0,1));
  error=ui.text("",13,Ui.RED,Ui.MEDIUM);error.setPadding(ui.dp(14),ui.dp(11),ui.dp(14),ui.dp(11));error.setBackground(ui.shape(Ui.ROSE,12));error.setVisibility(View.GONE);error.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);LinearLayout.LayoutParams ep=ui.wide(4);ep.setMarginStart(ui.dp(22));ep.setMarginEnd(ui.dp(22));panel.addView(error,ep);
  footer=ui.column();footer.setPadding(ui.dp(22),ui.dp(4),ui.dp(22),ui.dp(18));panel.addView(footer,Ui.wide());
  FrameLayout.LayoutParams pp=new FrameLayout.LayoutParams(-1,-2,Gravity.BOTTOM);pp.topMargin=ui.dp(28);screen.addView(panel,pp);dialog.setContentView(screen);
  Window w=dialog.getWindow();w.setLayout(-1,-1);w.setGravity(Gravity.BOTTOM);w.setDimAmount(.5f);w.getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);w.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE|WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_HIDDEN);
  if(Build.VERSION.SDK_INT>=30){w.setDecorFitsSystemWindows(false);screen.setOnApplyWindowInsetsListener((v,in)->{android.graphics.Insets bars=in.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()),ime=in.getInsets(WindowInsets.Type.ime());boolean typing=ime.bottom>bars.bottom;v.setPadding(bars.left,bars.top,bars.right,typing?ime.bottom:0);panel.setPadding(0,0,0,typing?0:bars.bottom);return WindowInsets.CONSUMED;});}
  dialog.setOnKeyListener((d,key,e)->{if(key==KeyEvent.KEYCODE_BACK){if(e.getAction()==KeyEvent.ACTION_UP)close();return true;}return false;});}
 /** The main button. The sheet stays open until the work succeeds, so nothing typed is lost. */
 Sheet main(String label,int kind,Runnable action){mainLabel=label;main=ui.button(label,0,kind,()->{error.setVisibility(View.GONE);action.run();});footer.addView(main,ui.wide(10));return this;}
 Sheet second(String label,int kind,Runnable action){footer.addView(ui.button(label,0,kind,action),ui.wide(8));return this;}
 void fail(String s){error.setText(s);error.setVisibility(View.VISIBLE);}
 void working(boolean on){if(main!=null){Ui.rename(main,on?"Please wait…":mainLabel);main.setEnabled(!on);main.setAlpha(on?.6f:1);}}
 boolean showing(){return dialog.isShowing()&&!closing;}
 Sheet show(){dialog.show();panel.setTranslationY(ui.dp(420));panel.animate().translationY(0).setDuration(260).setInterpolator(new android.view.animation.DecelerateInterpolator(2)).start();return this;}
 void close(){if(closing||!dialog.isShowing())return;closing=true;View f=dialog.getCurrentFocus();if(f!=null)((InputMethodManager)ui.c.getSystemService(android.content.Context.INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(f.getWindowToken(),0);panel.animate().translationY(panel.getHeight()).setDuration(180).withEndAction(this::dismiss).start();}
 void dismiss(){try{if(dialog.isShowing())dialog.dismiss();}catch(IllegalArgumentException ignored){}}
}
