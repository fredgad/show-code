import { LangTextI } from '@shared/interfaces';

const label = (ENG: string, RUS: string, ESP: string, EST: string, ARM: string): LangTextI => ({ ENG, RUS, ESP, EST, ARM });

export const SETTINGS_SECTIONS = {
  profile: {
    path: 'profile',
    icon: 'profile',
    title: label('Profile settings', 'Настройки профиля', 'Ajustes del perfil', 'Profiili seaded', 'Պրոֆիլի կարգավորումներ'),
    description: label('Change your username, email or password.', 'Измените логин, почту или пароль.', 'Cambia tu nombre de usuario, correo o contraseña.', 'Muuda kasutajanime, e-posti või parooli.', 'Փոխեք օգտանունը, էլ. փոստը կամ գաղտնաբառը։')
  },
  recording: {
    path: 'recording',
    icon: 'recorder',
    title: label('Recording settings', 'Настройки записи', 'Ajustes de grabación', 'Salvestamise seaded', 'Տեսագրման կարգավորումներ'),
    description: label('Set storage duration and protect recordings from deletion.', 'Настройте сроки хранения и защиту видео от удаления.', 'Configura el plazo de conservación y la protección contra el borrado.', 'Määra salvestiste säilitusaeg ja kustutuskaitse.', 'Սահմանեք պահպանման ժամկետը և ջնջումից պաշտպանությունը։')
  },
  permissions: {
    path: 'permissions',
    icon: 'admin',
    title: label('Permissions', 'Разрешения', 'Permisos', 'Õigused', 'Թույլտվություններ'),
    description: label('Check access to the camera, microphone and location.', 'Проверьте доступ к камере, микрофону и геолокации.', 'Comprueba el acceso a la cámara, al micrófono y a la ubicación.', 'Kontrolli kaamera, mikrofoni ja asukoha ligipääsu.', 'Ստուգեք տեսախցիկի, խոսափողի և տեղադրության հասանելիությունը։')
  },
  emergency: {
    path: 'emergency-launch',
    icon: 'sos',
    title: label('Emergency launch', 'Экстренный запуск', 'Inicio de emergencia', 'Hädaolukorra käivitus', 'Արտակարգ գործարկում'),
    description: label('SOS location and quick launch on Android.', 'Геолокация SOS и быстрый запуск на Android.', 'Ubicación de SOS e inicio rápido en Android.', 'SOS-asukoht ja kiirkäivitus Androidis.', 'SOS-ի տեղադրությունը և արագ գործարկումը Android-ում։')
  }
} as const;

export const SETTINGS_TEXT = {
  back: label('All settings', 'Все настройки', 'Todos los ajustes', 'Kõik seaded', 'Բոլոր կարգավորումները'),
  save: label('Save', 'Сохранить', 'Guardar', 'Salvesta', 'Պահպանել'),
  saving: label('Saving…', 'Сохраняем…', 'Guardando…', 'Salvestamine…', 'Պահպանվում է…'),
  saved: label('Settings saved.', 'Настройки сохранены.', 'Se han guardado los ajustes.', 'Seaded on salvestatud.', 'Կարգավորումները պահպանվել են։'),
  saveError: label('Could not save the settings.', 'Не удалось сохранить настройки.', 'No se pudieron guardar los ajustes.', 'Seadeid ei õnnestunud salvestada.', 'Չհաջողվեց պահպանել կարգավորումները։'),
  unavailable: label('These settings are currently unavailable.', 'Настройки пока недоступны.', 'Estos ajustes no están disponibles ahora.', 'Need seaded pole praegu saadaval.', 'Այս կարգավորումներն այժմ հասանելի չեն։'),
  locale: label('en', 'ru', 'es', 'et', 'hy')
};

export const RECORDING_SETTINGS_TEXT = {
  guard: label('Require a password for deletion', 'Запрашивать пароль при удалении', 'Pedir contraseña al borrar', 'Küsi kustutamisel parooli', 'Ջնջելիս պահանջել գաղտնաբառ'),
  guardHint: label('Require your account password when deleting a recording.', 'При удалении записи нужно будет ввести пароль аккаунта.', 'Para borrar una grabación se solicitará la contraseña de tu cuenta.', 'Salvestise kustutamisel küsitakse konto parooli.', 'Տեսագրությունը ջնջելիս կպահանջվի հաշվի գաղտնաբառը։'),
  delay: label('Deletion delay', 'Задержка удаления по запросу', 'Demora de borrado', 'Kustutamise viivitus', 'Ջնջման ուշացում'),
  delayHint: label('The delay is set when a new recording is created. You can find the scheduled deletion date in the vault.', 'Отсрочка закрепляется при создании записи. Дату запланированного удаления можно проверить в хранилище.', 'La demora se fija al crear la grabación. Puedes consultar la fecha de borrado programado en el almacenamiento.', 'Viivitus määratakse salvestise loomisel. Planeeritud kustutamise kuupäeva näed hoidlas.', 'Ուշացումը սահմանվում է տեսագրությունը ստեղծելիս։ Պլանավորված ջնջման ամսաթիվը տեսանելի է պահոցում։'),
  retention: label('Automatic deletion', 'Автоматическое удаление видео', 'Borrado automático', 'Automaatne kustutamine', 'Ավտոմատ ջնջում'),
  retentionHint: label('Set how long to keep new recordings before they are automatically deleted.', 'Задайте срок хранения новых записей до автоматического удаления.', 'Elige cuánto tiempo se guardarán las grabaciones nuevas antes del borrado automático.', 'Määra, kui kaua uusi salvestisi enne automaatset kustutamist säilitatakse.', 'Սահմանեք, թե որքան ժամանակ պահել նոր տեսագրությունները մինչև ավտոմատ ջնջումը։'),
  current: label('Saved duration', 'Сохранённый срок', 'Plazo guardado', 'Salvestatud aeg', 'Պահպանված ժամկետը'),
  maximum: label('Plan limit', 'Лимит тарифа', 'Límite del plan', 'Paketi piir', 'Սակագնի սահմանաչափը'),
  range: label('Allowed range', 'Допустимый диапазон', 'Intervalo permitido', 'Lubatud vahemik', 'Թույլատրելի միջակայքը'),
  duration: label('Duration', 'Срок', 'Duración', 'Kestus', 'Ժամկետ'),
  unit: label('Unit', 'Единица времени', 'Unidad de tiempo', 'Ajaühik', 'Ժամանակի միավոր'),
  minute: label('Minutes', 'Минуты', 'Minutos', 'Minutid', 'Րոպեներ'),
  hour: label('Hours', 'Часы', 'Horas', 'Tunnid', 'Ժամեր'),
  day: label('Days', 'Дни', 'Días', 'Päevad', 'Օրեր'),
  month: label('Months', 'Месяцы', 'Meses', 'Kuud', 'Ամիսներ'),
  monthLength: label('One month is 30 days.', 'Один месяц равен 30 дням.', 'Un mes equivale a 30 días.', 'Üks kuu on 30 päeva.', 'Մեկ ամիսը 30 օր է։'),
  immediate: label('Without delay', 'Без задержки', 'Sin demora', 'Viivituseta', 'Առանց ուշացման'),
  confirmImmediate: label('Delete without delay?', 'Удалять без задержки?', '¿Borrar sin demora?', 'Kas kustutada viivituseta?', 'Ջնջե՞լ առանց ուշացման։'),
  immediateHint: label('When you request deletion of a new recording, it will be removed immediately.', 'При запросе на удаление новой записи она будет удалена сразу.', 'Una grabación nueva se eliminará de inmediato cuando solicites borrarla.', 'Uus salvestis kustutatakse kohe, kui seda taotled.', 'Նոր տեսագրությունը կջնջվի անմիջապես՝ ջնջման հարցումից հետո։'),
  disable: label('Turn off deletion protection', 'Отключить защиту от удаления', 'Desactivar la protección contra el borrado', 'Lülita kustutuskaitse välja', 'Անջատել ջնջումից պաշտպանությունը'),
  enterPassword: label('Enter your account password to turn off protection.', 'Введите пароль аккаунта, чтобы отключить защиту.', 'Introduce la contraseña de tu cuenta para desactivar la protección.', 'Kaitse väljalülitamiseks sisesta konto parool.', 'Պաշտպանությունն անջատելու համար մուտքագրեք հաշվի գաղտնաբառը։'),
  password: label('Account password', 'Пароль аккаунта', 'Contraseña de la cuenta', 'Konto parool', 'Հաշվի գաղտնաբառը'),
  cancel: label('Cancel', 'Отмена', 'Cancelar', 'Loobu', 'Չեղարկել'),
  apply: label('Apply', 'Применить', 'Aplicar', 'Rakenda', 'Կիրառել'),
  continuity: label('When the connection drops', 'При обрыве связи', 'Si se interrumpe la conexión', 'Ühenduse katkemisel', 'Կապի խզման դեպքում'),
  continuityHint: label('Set the local storage limit and uploads over mobile data in E-stream on the recording phone.', 'Лимит локального хранилища и догрузку через мобильную сеть можно настроить в E-stream на телефоне, с которого ведётся запись.', 'Configura el límite de almacenamiento local y las subidas con datos móviles en E-stream, en el teléfono que graba.', 'Määra kohaliku salvestusruumi piir ja mobiilse andmeside kaudu üleslaadimine salvestavas telefonis E-streamis.', 'Տեղային պահոցի սահմանաչափը և բջջային ցանցով վերբեռնումը կարգավորեք տեսագրող հեռախոսի E-stream հավելվածում։')
};

export const PERMISSIONS_SETTINGS_TEXT = {
  intro: label('Manage the access you give E-stream in this browser.', 'Управляйте доступом E-stream в этом браузере.', 'Gestiona el acceso que das a E-stream en este navegador.', 'Halda E-streami ligipääsu selles brauseris.', 'Կառավարեք E-stream-ի հասանելիությունն այս զննարկիչում։'),
  camera: label('Camera', 'Камера', 'Cámara', 'Kaamera', 'Տեսախցիկ'),
  microphone: label('Microphone', 'Микрофон', 'Micrófono', 'Mikrofon', 'Խոսափող'),
  geolocation: label('Location', 'Геолокация', 'Ubicación', 'Asukoht', 'Տեղադրություն'),
  prompt: label('Ask for access', 'Требуется разрешение', 'Requiere permiso', 'Vajab luba', 'Պահանջվում է թույլտվություն'),
  granted: label('Allowed', 'Разрешено', 'Permitido', 'Lubatud', 'Թույլատրված է'),
  denied: label('Blocked', 'Заблокировано', 'Bloqueado', 'Blokeeritud', 'Արգելափակված է'),
  unknown: label('Check on this device', 'Можно проверить', 'Puedes comprobarlo', 'Saad kontrollida', 'Կարելի է ստուգել'),
  unsupported: label('Unavailable in this browser', 'Недоступно в этом браузере', 'No disponible en este navegador', 'Selles brauseris pole saadaval', 'Այս զննարկիչում հասանելի չէ'),
  checking: label('Checking…', 'Проверяем…', 'Comprobando…', 'Kontrollimine…', 'Ստուգվում է…'),
  blockedHint: label('Change this permission in your browser’s site settings.', 'Измените разрешение в настройках сайта в браузере.', 'Cambia este permiso en los ajustes del sitio en el navegador.', 'Muuda õigust brauseri saidiseadetes.', 'Փոխեք թույլտվությունը զննարկիչի կայքի կարգավորումներում։'),
  failed: label('Access could not be checked. Check the device and try again.', 'Не удалось проверить доступ. Проверьте устройство и повторите попытку.', 'No se pudo comprobar el acceso. Comprueba el dispositivo e inténtalo de nuevo.', 'Ligipääsu ei õnnestunud kontrollida. Kontrolli seadet ja proovi uuesti.', 'Չհաջողվեց ստուգել հասանելիությունը։ Ստուգեք սարքը և կրկին փորձեք։'),
  allow: label('Allow', 'Разрешить', 'Permitir', 'Luba', 'Թույլատրել'),
  test: label('Test access', 'Проверить доступ', 'Comprobar acceso', 'Kontrolli ligipääsu', 'Ստուգել հասանելիությունը'),
  refresh: label('Refresh status', 'Обновить статус', 'Actualizar estado', 'Värskenda olekut', 'Թարմացնել կարգավիճակը')
};

export const EMERGENCY_SETTINGS_TEXT = {
  location: label('SOS location', 'Геолокация SOS', 'Ubicación de SOS', 'SOS-asukoht', 'SOS-ի տեղադրություն'),
  locationHint: label('E-stream on your phone applies this choice after refreshing your profile.', 'Приложение на телефоне применит этот выбор после обновления профиля.', 'E-stream en tu teléfono aplicará esta opción después de actualizar el perfil.', 'Telefoni E-stream rakendab valiku pärast profiili värskendamist.', 'Հեռախոսի E-stream հավելվածը կկիրառի այս ընտրությունը պրոֆիլը թարմացնելուց հետո։'),
  methods: label('Quick launch on Android', 'Быстрый запуск на Android', 'Inicio rápido en Android', 'Kiirkäivitus Androidis', 'Արագ գործարկում Android-ում'),
  methodsHint: label('Manage and test these shortcuts in E-stream on your Android phone.', 'Настройте и проверьте эти способы в E-stream на телефоне с Android.', 'Configura y prueba estos accesos en E-stream, en tu teléfono Android.', 'Seadista ja testi neid otseteid E-streamis oma Android-telefonis.', 'Կարգավորեք և ստուգեք այս եղանակները ձեր Android հեռախոսի E-stream հավելվածում։')
};

export const SOS_LOCATION_OPTIONS = [
  { value: 'request', title: label("Request and share", "Запрашивать и передавать", "Solicitar y compartir", "Küsi ja jaga", "Հարցնել և փոխանցել"), description: label("When needed, the app requests access and offers to enable GEO. Recording starts without waiting for coordinates.", "При необходимости приложение попросит доступ и предложит включить GEO. Запись начнётся без ожидания координат.", "Si hace falta, la app solicitará acceso y ofrecerá activar GEO. La grabación empieza sin esperar las coordenadas.", "Vajaduse korral küsib rakendus õigust ja pakub asukoha lubamist. Salvestamine algab koordinaate ootamata.", "Անհրաժեշտության դեպքում հավելվածը թույլտվություն է խնդրում և առաջարկում միացնել GEO-ն։ Ձայնագրումը սկսվում է՝ առանց կոորդինատներին սպասելու։") },
  { value: 'available', title: label("Share when available", "Передавать, если доступно", "Compartir si está disponible", "Jaga, kui saadaval", "Փոխանցել, երբ հասանելի է"), description: label("Use location that is already available without showing system prompts at launch.", "Использовать уже доступную геолокацию, ничего не запрашивая при запуске.", "Usar la ubicación ya disponible sin mostrar solicitudes del sistema al iniciar.", "Kasuta juba saadaval olevat asukohta ilma käivitamisel süsteemipäringuid näitamata.", "Օգտագործել արդեն հասանելի տեղադրությունը՝ մեկնարկին համակարգային հարցումներ չցուցադրելով։") },
  { value: 'off', title: label("Do not share", "Не передавать", "No compartir", "Ära jaga", "Չփոխանցել"), description: label("Do not obtain or attach coordinates to this recording.", "Не получать и не прикреплять координаты к этой записи.", "No obtener ni adjuntar coordenadas a esta grabación.", "Ära hangi ega lisa sellele salvestisele koordinaate.", "Չստանալ և չկցել տեղադրությունը այս ձայնագրությանը։") },
] as const;

export const ANDROID_LAUNCH_METHODS = [
  label("Android quick settings tile", "Шторка Android", "Cortina de Android", "Androidi kiirseadete paan", "Android արագ կարգավորումների սալիկ"),
  label("Home screen widget", "Виджет на главном экране", "Widget en la pantalla de inicio", "Avakuva vidin", "Գլխավոր էկրանի վիջեթ"),
  label("Three Volume Down presses", "Три нажатия уменьшения громкости", "Tres pulsaciones de bajar volumen", "Kolm helitugevuse vähendamise vajutust", "Ձայնի իջեցման երեք սեղմում"),
];
