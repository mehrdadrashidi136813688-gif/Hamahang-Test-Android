package com.hamahang.app;

import android.app.Activity;
import android.os.Bundle;
import android.graphics.Color;
import android.view.Gravity;
import android.widget.*;
import java.util.Calendar;
import java.util.Locale;

public class CalendarActivity extends Activity {
  private int jy,jm;
  private TextView monthTitle, grid;
  private final String[] months={"فروردین","اردیبهشت","خرداد","تیر","مرداد","شهریور","مهر","آبان","آذر","دی","بهمن","اسفند"};
  @Override public void onCreate(Bundle b){super.onCreate(b);getWindow().setStatusBarColor(Color.rgb(28,18,42));getWindow().setNavigationBarColor(Color.rgb(28,18,42));int[] d=toJalali(Calendar.getInstance());jy=d[0];jm=d[1];render();}
  private TextView text(String s,int size){TextView t=new TextView(this);t.setText(s);t.setTextColor(Color.WHITE);t.setTextSize(size);t.setGravity(Gravity.CENTER);t.setPadding(5,12,5,12);return t;}
  private void render(){
    LinearLayout root=new LinearLayout(this);root.setOrientation(1);root.setPadding(18,18,18,18);root.setBackgroundColor(Color.rgb(24,16,34));
    TextView title=text("تقویم جلالی هماهنگ",24);title.setTextColor(Color.rgb(224,189,114));root.addView(title);
    TextView history=text("به یاد حکیم عمر خیام نیشابوری و دانشمندان تقویم جلالی",13);root.addView(history);
    LinearLayout nav=new LinearLayout(this);nav.setGravity(Gravity.CENTER);Button prev=new Button(this);prev.setText("‹");Button next=new Button(this);next.setText("›");monthTitle=text("",20);nav.addView(prev);nav.addView(monthTitle,new LinearLayout.LayoutParams(0,-2,1));nav.addView(next);root.addView(nav);
    grid=text("",17);root.addView(grid,new LinearLayout.LayoutParams(-1,0,1));
    prev.setOnClickListener(v->{jm--;if(jm<1){jm=12;jy--;}render();});next.setOnClickListener(v->{jm++;if(jm>12){jm=1;jy++;}render();});
    TextView note=text("نجوم و جهت‌یابی\nستاره قطبی تقریباً در راستای شمال جغرافیایی دیده می‌شود. برای یافتن آن، امتداد دو ستاره کناری کاسه دب اکبر را حدود پنج برابر ادامه بده. صورت‌های فلکی الگوهای ظاهری ستارگان‌اند و فاصله واقعی ستاره‌ها ممکن است بسیار زیاد باشد.",14);note.setBackgroundColor(Color.rgb(52,35,66));root.addView(note);
    setContentView(root);monthTitle.setText(months[jm-1]+" "+jy);
    StringBuilder s=new StringBuilder("ش     ی     د     س     چ     پ     ج\n");int start=(jm==1?0: (jm*2)%7);for(int i=0;i<start;i++)s.append("       ");int count=jm<=6?31:jm<=11?30:((jy%4==3)?30:29);for(int d=1;d<=count;d++){s.append(String.format(Locale.US,"%2d",d)).append("     ");if((start+d)%7==0)s.append("\n");}grid.setText(s.toString());
  }
  public static int[] todayJalali(){return toJalali(Calendar.getInstance());}\n  private static int[] toJalali(Calendar c){int gy=c.get(Calendar.YEAR),gm=c.get(Calendar.MONTH)+1,gd=c.get(Calendar.DAY_OF_MONTH);int[] gdm={0,31,59,90,120,151,181,212,243,273,304,334};int gy2=gm>2?gy+1:gy;int days=355666+365*gy+(gy2+3)/4-(gy2+99)/100+(gy2+399)/400+gd+gdm[gm-1];int jy=-1595+33*(days/12053);days%=12053;jy+=4*(days/1461);days%=1461;if(days>365){jy+=(days-1)/365;days=(days-1)%365;}int jm, jd;if(days<186){jm=1+days/31;jd=1+days%31;}else{jm=7+(days-186)/30;jd=1+(days-186)%30;}return new int[]{jy,jm,jd};}
}