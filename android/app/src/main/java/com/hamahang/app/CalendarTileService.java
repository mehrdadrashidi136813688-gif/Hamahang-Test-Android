package com.hamahang.app;
import android.service.quicksettings.Tile;import android.service.quicksettings.TileService;import android.content.Intent;
public class CalendarTileService extends TileService{
 @Override public void onClick(){super.onClick();Intent i=new Intent(this,CalendarActivity.class);i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);startActivityAndCollapse(i);}
 @Override public void onStartListening(){super.onStartListening();Tile t=getQsTile();if(t!=null){t.setLabel("تقویم هماهنگ");t.setState(Tile.STATE_INACTIVE);t.updateTile();}}
}