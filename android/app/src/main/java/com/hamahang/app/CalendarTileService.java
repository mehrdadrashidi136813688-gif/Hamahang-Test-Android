package com.hamahang.app;
import android.service.quicksettings.*;import android.content.*;
public class CalendarTileService extends TileService{
 public void onClick(){super.onClick();Intent i=new Intent(this,CalendarActivity.class);i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);startActivityAndCollapse(i);}
 public void onStartListening(){super.onStartListening();Tile t=getQsTile();if(t!=null){t.setLabel("تقویم هماهنگ");t.setState(Tile.STATE_INACTIVE);t.updateTile();}}
}