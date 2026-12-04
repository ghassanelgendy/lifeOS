update screentime_daily_app_stats set category='Social', updated_at=now()
where category='Entertainment' and (lower(trim(app_name)) in ('tiktok','tiktok lite','com.zhiliaoapp.musically','com.ss.android.ugc.trill')
  or process_path in ('com.zhiliaoapp.musically','com.ss.android.ugc.trill','com.zhiliaoapp.musically.go'));
