package org.tutorda.fieldforce;
import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Typeface;
import android.graphics.drawable.*;
import android.text.TextUtils;
import android.view.*;
import android.view.accessibility.AccessibilityNodeInfo;
import android.widget.*;
import java.util.*;

/** The look of the app: colours, font, spacing and the parts every screen is built from. */
final class Ui {
 static final int INK=0xff10241d,FOREST=0xff0b3d2e,GREEN=0xff0f6b4c,MARIGOLD=0xffffb21e,BG=0xfff3f6f2,CARD=0xffffffff,LINE=0xffdde5dd,
  MUTED=0xff56685f,MINT=0xffdff1e6,SAND=0xfffff0cf,SAND_TEXT=0xff6f4500,RED=0xffb3261e,ROSE=0xfffce8e6,ON_FOREST=0xffc5ddd0;
 static final int REGULAR=0,MEDIUM=1,SEMI=2,BOLD=3;
 final Context c;private final Typeface[] fonts;private final float density;
 Ui(Context context){c=context;density=c.getResources().getDisplayMetrics().density;
  fonts=new Typeface[]{c.getResources().getFont(R.font.poppins_regular),c.getResources().getFont(R.font.poppins_medium),c.getResources().getFont(R.font.poppins_semibold),c.getResources().getFont(R.font.poppins_bold)};}

 int dp(float n){return Math.round(n*density);}
 GradientDrawable shape(int color,float radius){GradientDrawable d=new GradientDrawable();d.setColor(color);d.setCornerRadius(dp(radius));return d;}
 GradientDrawable outline(int color,float radius,int stroke,float width){GradientDrawable d=shape(color,radius);d.setStroke(dp(width),stroke);return d;}
 Drawable tap(Drawable content,float radius,int ripple){return new RippleDrawable(ColorStateList.valueOf(ripple),content,shape(0xffffffff,radius));}

 TextView text(String s,float size,int color,int weight){TextView t=new TextView(c);t.setText(s);t.setTextSize(size);t.setTextColor(color);t.setTypeface(fonts[weight]);t.setIncludeFontPadding(false);t.setLineSpacing(0,size>=20?.86f:.98f);return t;}
 /** For words in a small tile: they grow with the phone's text size, but only as far as they fit. */
 TextView small(String s,float size,int color,int weight){TextView t=text(s,size,color,weight);t.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX,Math.min(t.getTextSize(),size*density*1.2f));t.setSingleLine(true);t.setEllipsize(TextUtils.TruncateAt.END);return t;}
 ImageView icon(int res,int color,float size){ImageView i=new ImageView(c);i.setImageResource(res);i.setImageTintList(ColorStateList.valueOf(color));i.setLayoutParams(new LinearLayout.LayoutParams(dp(size),dp(size)));i.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);return i;}
 LinearLayout column(){LinearLayout l=new LinearLayout(c);l.setOrientation(LinearLayout.VERTICAL);return l;}
 LinearLayout row(){LinearLayout l=new LinearLayout(c);l.setGravity(Gravity.CENTER_VERTICAL);return l;}
 LinearLayout card(){LinearLayout l=column();l.setBackground(outline(CARD,20,LINE,1));l.setPadding(dp(18),dp(18),dp(18),dp(18));return l;}

 static LinearLayout.LayoutParams wide(){return new LinearLayout.LayoutParams(-1,-2);}
 LinearLayout.LayoutParams wide(float top){LinearLayout.LayoutParams p=wide();p.topMargin=dp(top);return p;}
 static LinearLayout.LayoutParams fill(){return new LinearLayout.LayoutParams(0,-2,1);}
 LinearLayout.LayoutParams after(View v,float start){ViewGroup.LayoutParams old=v.getLayoutParams();LinearLayout.LayoutParams p=old==null?new LinearLayout.LayoutParams(-2,-2):new LinearLayout.LayoutParams(old.width,old.height);p.setMarginStart(dp(start));return p;}

 /** Tells screen readers that a plain view is a button. */
 void asButton(View v,boolean selected){v.setSelected(selected);v.setAccessibilityDelegate(new View.AccessibilityDelegate(){@Override public void onInitializeAccessibilityNodeInfo(View host,AccessibilityNodeInfo info){super.onInitializeAccessibilityNodeInfo(host,info);info.setClassName(Button.class.getName());}});}

 static final int PRIMARY=0,ACCENT=1,SOFT=2,DANGER=3,GHOST=4;
 /** A full-width button with an optional icon. */
 LinearLayout button(String label,int icon,int kind,Runnable action){
  int fg=kind==PRIMARY?0xffffffff:kind==ACCENT?INK:kind==DANGER?RED:kind==GHOST?GREEN:INK,bg=kind==PRIMARY?GREEN:kind==ACCENT?MARIGOLD:kind==DANGER?ROSE:kind==GHOST?0:0xffe6ede6;
  LinearLayout b=row();b.setGravity(Gravity.CENTER);b.setMinimumHeight(dp(54));b.setPadding(dp(16),dp(10),dp(16),dp(10));b.setBackground(tap(shape(bg,16),16,kind==PRIMARY?0x33ffffff:0x1f0b3d2e));
  if(icon!=0)b.addView(icon(icon,fg,20));TextView t=text(label,15,fg,SEMI);t.setGravity(Gravity.CENTER);LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-2,-2);if(icon!=0)p.setMarginStart(dp(9));b.addView(t,p);b.setTag(t);
  asButton(b,false);b.setOnClickListener(v->action.run());return b;}
 static void rename(LinearLayout button,String label){((TextView)button.getTag()).setText(label);}

 ImageView round(int icon,String name,int bg,int fg,Runnable action){ImageView i=icon(icon,fg,48);i.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_YES);i.setPadding(dp(13),dp(13),dp(13),dp(13));i.setBackground(tap(shape(bg,24),24,0x1f0b3d2e));i.setContentDescription(name);asButton(i,false);i.setOnClickListener(v->action.run());return i;}

 /** A coloured square holding an icon or the first letters of a name. */
 FrameLayout badge(View inside,int bg,float size){FrameLayout f=new FrameLayout(c);f.setBackground(shape(bg,size*.32f));FrameLayout.LayoutParams p=new FrameLayout.LayoutParams(-2,-2,Gravity.CENTER);if(inside instanceof ImageView){p.width=inside.getLayoutParams().width;p.height=inside.getLayoutParams().height;}f.addView(inside,p);f.setLayoutParams(new LinearLayout.LayoutParams(dp(size),dp(size)));f.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);return f;}
 FrameLayout initials(String name,int bg,int fg,float size){String[] w=name.trim().split("\\s+");StringBuilder s=new StringBuilder();if(!w[0].isEmpty())s.appendCodePoint(w[0].codePointAt(0));if(w.length>1)s.appendCodePoint(w[w.length-1].codePointAt(0));return badge(text(s.toString().toUpperCase(Locale.getDefault()),size*.34f,fg,SEMI),bg,size);}
 TextView pill(String s,int bg,int fg){TextView t=text(s,12,fg,SEMI);t.setBackground(shape(bg,20));t.setPadding(dp(11),dp(6),dp(11),dp(6));t.setSingleLine(true);t.setEllipsize(TextUtils.TruncateAt.END);return t;}

 /** A list line: icon, title, small text and what is on the right. */
 LinearLayout item(View lead,String title,String detail,View end,Runnable action){
  LinearLayout r=row();r.setMinimumHeight(dp(68));r.setPadding(dp(14),dp(12),dp(14),dp(12));if(lead!=null)r.addView(lead);
  LinearLayout words=column();TextView t=text(title,15,INK,SEMI);words.addView(t);if(detail!=null&&!detail.isEmpty()){TextView d=text(detail,13,MUTED,REGULAR);words.addView(d,wide(4));}
  LinearLayout.LayoutParams p=fill();if(lead!=null)p.setMarginStart(dp(14));p.setMarginEnd(dp(8));r.addView(words,p);if(end!=null)r.addView(end);
  if(action!=null){r.setBackground(tap(null,16,0x1f0b3d2e));asButton(r,false);r.setOnClickListener(v->action.run());}return r;}
 ImageView arrow(){return icon(R.drawable.i_chevron,0xff93a39b,20);}
 /** Several list lines in one card. */
 LinearLayout group(View... items){LinearLayout g=column();g.setBackground(outline(CARD,20,LINE,1));g.setClipToOutline(true);boolean first=true;for(View v:items){if(!first){View line=new View(c);line.setBackgroundColor(0xffedf1ed);LinearLayout.LayoutParams p=new LinearLayout.LayoutParams(-1,dp(1));boolean icon=v instanceof LinearLayout&&((LinearLayout)v).getChildAt(0) instanceof FrameLayout;p.setMarginStart(dp(icon?72:14));p.setMarginEnd(dp(icon?0:14));g.addView(line,p);}g.addView(v,wide());first=false;}return g;}

 EditText input(LinearLayout into,String label,String value,String hint,int type){
  into.addView(text(label,13,INK,MEDIUM),wide(16));EditText e=new EditText(c);e.setSingleLine(true);e.setInputType(type);e.setTypeface(fonts[REGULAR]);e.setText(value);e.setHint(hint);e.setContentDescription(null);e.setTextSize(16);e.setTextColor(INK);e.setHintTextColor(0xff74857c);e.setPadding(dp(16),dp(12),dp(16),dp(12));e.setMinHeight(dp(54));
  StateListDrawable s=new StateListDrawable();s.addState(new int[]{android.R.attr.state_focused},outline(CARD,14,GREEN,2));s.addState(new int[]{},outline(CARD,14,0xffc6d2c8,1));e.setBackground(s);
  TextView title=(TextView)into.getChildAt(into.getChildCount()-1);e.setId(View.generateViewId());title.setLabelFor(e.getId());into.addView(e,wide(7));return e;}

 interface Picked{void at(int index);}
 /** Tap-to-choose chips, used in place of a drop-down list. */
 Flow chips(String[] names,int selected,Picked picked){Flow f=new Flow(c,dp(8));TextView[] all=new TextView[names.length];for(int i=0;i<names.length;i++){int n=i;TextView t=text(names[i],14,INK,MEDIUM);t.setPadding(dp(16),dp(14),dp(16),dp(14));all[i]=t;t.setOnClickListener(v->{for(int k=0;k<all.length;k++)chip(all[k],k==n);picked.at(n);});chip(t,i==selected);f.addView(t);}return f;}
 private void chip(TextView t,boolean on){t.setBackground(tap(on?shape(FOREST,24):outline(CARD,24,0xffc6d2c8,1),24,0x1f0b3d2e));t.setTextColor(on?0xffffffff:INK);asButton(t,on);}

 /** Puts views side by side and continues on the next line. */
 static final class Flow extends ViewGroup{
  private final int gap;Flow(Context c,int gap){super(c);this.gap=gap;}
  @Override protected void onMeasure(int w,int h){int max=MeasureSpec.getSize(w);setMeasuredDimension(max,place(max,true));}
  @Override protected void onLayout(boolean changed,int l,int t,int r,int b){place(r-l,false);}
  private int place(int max,boolean measure){int x=0,y=0,line=0;boolean rtl=getLayoutDirection()==LAYOUT_DIRECTION_RTL;for(int i=0;i<getChildCount();i++){View v=getChildAt(i);if(measure)v.measure(MeasureSpec.makeMeasureSpec(max,MeasureSpec.AT_MOST),MeasureSpec.makeMeasureSpec(0,MeasureSpec.UNSPECIFIED));int w=v.getMeasuredWidth(),h=v.getMeasuredHeight();if(x>0&&x+w>max){x=0;y+=line+gap;line=0;}if(!measure){int left=rtl?max-x-w:x;v.layout(left,y,left+w,y+h);}x+=w+gap;line=Math.max(line,h);}return y+line;}
 }
}
