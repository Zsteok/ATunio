package app.atunio.mobile;
import android.app.*;
import android.content.Context;
import java.util.*;
final class Strings {
 static final List<String> tags=Arrays.asList("zh-CN","zh-TW","en","ja","de","es","fr","pt");
 static String system(Context c){
  Locale l=c.getResources().getConfiguration().getLocales().get(0);
  if("zh".equals(l.getLanguage()))
   return "Hant".equals(l.getScript())||Arrays.asList("TW","HK","MO").contains(l.getCountry())?"zh-TW":"zh-CN";
  return tags.contains(l.getLanguage())?l.getLanguage():"en";
 }
 private static final String[][] values={
  {"保号提醒","保號提醒","Renewal reminders","更新通知","Erinnerungen","Avisos de renovación","Rappels de renouvellement","Lembretes de renovação"},
  {"有 {0} 个号码需要保号，点击查看详情","待保號的號碼有 {0} 個，點按查看詳情","Numbers due for renewal: {0} Tap for details","更新が必要な番号は {0} 件です タップして確認","Fällige Nummern: {0} Für Details tippen","Números por renovar: {0} Toca para verlos","Numéros à renouveler : {0} Touchez pour les afficher","Números a renovar: {0} Toque para ver"},
  {"请在系统设置中允许通知","請在系統設定中允許通知","Allow notifications in system settings","システム設定で通知を許可してください","Hinweise in den Systemeinstellungen erlauben","Permite avisos en los ajustes del sistema","Autorisez les notifications dans les réglages système","Permita notificações nos ajustes do sistema"},
  {"已开启每日检查","已開啟每日檢查","Daily checks enabled","毎日の確認を開始しました","Tägliche Prüfung aktiviert","Comprobación diaria activada","Vérification quotidienne activée","Verificação diária ativada"},
  {"已关闭通知","已關閉通知","Notifications off","通知をオフにしました","Hinweise deaktiviert","Avisos desactivados","Notifications désactivées","Avisos desativados"},
  {"文件已保存","檔案已儲存","File saved","保存しました","Datei gespeichert","Archivo guardado","Fichier enregistré","Arquivo salvo"},
  {"文件操作失败，请检查文件或权限","檔案操作失敗，請檢查檔案或權限","Check the file and permissions","ファイルと権限を確認してください","Datei und Berechtigungen prüfen","Revisa el archivo y los permisos","Vérifiez le fichier et les autorisations","Verifique o arquivo e as permissões"}
 };
 static String get(Context c,int key){
  String lang=Reminder.prefs(c).getString("language","system");
  int index=tags.indexOf("system".equals(lang)?system(c):lang);
  return values[key][index<0?tags.indexOf("en"):index];
 }
 static void channel(Context c){
  c.getSystemService(NotificationManager.class).createNotificationChannel(new NotificationChannel(Reminder.CHANNEL,get(c,0),NotificationManager.IMPORTANCE_DEFAULT));
 }
}
