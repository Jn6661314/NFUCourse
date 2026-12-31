package com.jn.schedule;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

/** 收到上课提醒闹钟后发出本地通知。 */
public class ReminderReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (!ReminderManager.isEnabled(context)) return;
        String title = intent.getStringExtra("title");
        String place = intent.getStringExtra("place");
        String teacher = intent.getStringExtra("teacher");
        String time = intent.getStringExtra("time");
        int id = intent.getIntExtra("id", 1001);
        if (title == null) return;

        ReminderManager.createChannel(context);
        Intent open = new Intent(context, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pi = PendingIntent.getActivity(context, id, open, flags);

        String content = (place == null || place.isEmpty() ? "教室待定" : place)
                + (time == null || time.isEmpty() ? "" : " · " + time)
                + (teacher == null || teacher.isEmpty() ? "" : " · " + teacher);
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) b = new Notification.Builder(context, ReminderManager.CHANNEL);
        else b = new Notification.Builder(context);
        b.setContentTitle("上课提醒：" + title)
         .setContentText(content)
         .setSmallIcon(android.R.drawable.ic_popup_reminder)
         .setContentIntent(pi)
         .setAutoCancel(true)
         .setPriority(Notification.PRIORITY_HIGH);
        if (Build.VERSION.SDK_INT < 26) b.setVibrate(new long[]{0, 250, 120, 250});

        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.notify(id, b.build());
    }
}
