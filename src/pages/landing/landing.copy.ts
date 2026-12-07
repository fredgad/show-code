import { LangEnum } from '@shared/interfaces';

export const HERO_CAPTIONS = ['tunnel', 'document', 'gesture', 'waterfront'] as const;
type HeroCaption = typeof HERO_CAPTIONS[number];

interface LandingItem {
  title: string;
  text: string;
}

export interface LandingTransferCopy extends LandingItem {
  serverLabel: string;
  encoder: string;
  recording: string;
  awaitingParts: string;
  signing: string;
  verifiable: string;
  allParts: string;
  online: string;
  readyToRecord: string;
  stopped: string;
  offline: string;
  restored: string;
  waiting: string;
  demoLabel: string;
  play: string;
  pause: string;
  resume: string;
  nextPhase: string;
  received: string;
  backlogReceived: string;
}

export interface LandingPresentationCopy {
  title: string;
  description: string;
  open: string;
  close: string;
  loading: string;
  unavailable: string;
  retry: string;
}

interface LandingCopy {
  title: string;
  description: string;
  skip: string;
  nav: {
    label: string;
    how: string;
    presentation: string;
    verify: string;
    language: string;
    signIn: string;
    account: string;
    menu: string;
  };
  hero: {
    label: string;
    title: string;
    captions: Record<HeroCaption, LandingItem>;
    download: string;
    verify: string;
    play: string;
    pause: string;
    resume: string;
    recorder: {
      title: string;
      emergency: string;
      verifiable: string;
      location: string;
      stop: string;
      shortcutLabel: string;
      shortcutGesture: string;
    };
  };
  how: LandingTransferCopy;
  deck: LandingPresentationCopy;
  situations: { title: string; items: LandingItem[] };
  verify: LandingItem & { action: string };
  faq: { title: string; items: (LandingItem & { download?: boolean })[] };
  article: string;
  contact: string;
}

export const LANDING_COPY: Record<LangEnum, LandingCopy> = {
  [LangEnum.RUS]: {
    title: 'E-stream — проверяемая видеозапись',
    description: 'Записывайте важные события, сохраняйте видео удалённо и оповещайте доверенных людей в режиме SOS.',
    skip: 'К содержимому',
    nav: {
      label: 'Основная навигация',
      how: 'Как это работает',
      presentation: 'Презентация',
      verify: 'Верификация',
      language: 'Язык сайта',
      signIn: 'Войти',
      account: 'Мой профиль',
      menu: 'Меню'
    },
    hero: {
      label: 'Приложение для экстренной и проверяемой видеозаписи',
      title: 'Запись как защита',
      captions: {
        tunnel: { title: 'Экстренная запись', text: 'Когда важно показать, как всё было.' },
        document: {
          title: 'Видеодокумент',
          text: 'Снимите момент подписания. Можно проверить, менялась ли запись.'
        },
        gesture: {
          title: 'Повторите жест в кадре',
          text: 'Позже его можно сверить с заданием сервера.'
        },
        waterfront: { title: 'Обстановка в кадре', text: 'Снимите место таким, каким вы его застали.' }
      },
      download: 'Скачать для Android',
      verify: 'Проверить запись',
      play: 'Запустить демонстрацию',
      pause: 'Приостановить демонстрацию',
      resume: 'Возобновить демонстрацию',
      recorder: {
        title: 'Видео регистратор',
        emergency: 'Экстренная',
        verifiable: 'Проверяемая',
        location: 'Передавать геолокацию',
        stop: 'Остановить запись',
        shortcutLabel: 'SOS с экрана блокировки',
        shortcutGesture: 'Громкость вниз\u00a0×3'
      }
    },
    how: {
      title: 'Запись передаётся на сервер по ходу съёмки',
      text: 'Видео кодируется непрерывно и сохраняется короткими фрагментами. Когда отсутствует связь, новые фрагменты сохраняются на телефоне и отправляются автоматически, когда сеть возвращается.',
      serverLabel: 'Сервер',
      encoder: 'Кодирование',
      recording: 'Видеозапись',
      awaitingParts: 'Ожидание',
      signing: 'Подписание',
      verifiable: 'Можно проверить',
      allParts: 'Все части получены',
      online: 'Трансляция',
      readyToRecord: 'Готово к записи',
      stopped: 'Запись остановлена',
      offline: 'Нет соединения',
      restored: 'Связь восстановилась',
      waiting: 'Ожидают отправки',
      demoLabel: 'Передача записи',
      play: 'Запустить анимацию',
      pause: 'Пауза',
      resume: 'Продолжить',
      nextPhase: 'Следующий этап',
      received: 'Фрагмент принят сервером',
      backlogReceived: 'Накопленные фрагменты приняты сервером'
    },
    deck: {
      title: 'Презентация E-stream',
      description: 'Путь записи, работа SOS, доступ к материалам и сценарии для команд.',
      open: 'Смотреть',
      close: 'Закрыть презентацию',
      loading: 'Загрузка презентации…',
      unavailable: 'Не удалось загрузить презентацию.',
      retry: 'Повторить'
    },
    situations: {
      title: 'Когда запись пригодится',
      items: [
        {
          title: 'В дороге и в незнакомом месте',
          text: 'Если обстановка тревожит, зафиксируйте происходящее и оповестите тех, кому доверяете.'
        },
        { title: 'На работе и на выезде', text: 'Сохраните ход работ, состояние объекта или детали важной встречи.' },
        {
          title: 'Когда вы стали свидетелем',
          text: 'Сохраните исходную запись события, чтобы к ней можно было вернуться и проверить её происхождение.'
        }
      ]
    },
    verify: {
      title: 'Уже есть запись E-stream?',
      text: 'Проверьте MP4, пакет доказательств или ссылку на MP4 прямо в браузере.',
      action: 'Открыть верификацию'
    },
    faq: {
      title: 'Частые вопросы',
      items: [
        {
          title: 'Что подтверждает верификация?',
          text: 'Проверка помогает подтвердить происхождение записи и совпадение файла с сохранённой версией. Обстоятельства события оцениваются отдельно.'
        },
        {
          title: 'Что будет, если пропадёт интернет?',
          text: 'Запись может продолжаться на устройстве. Уже загруженные части остаются в хранилище, а передача оставшихся возобновляется, когда связь возвращается. Статус виден в приложении.'
        },
        {
          title: 'Кого оповестит SOS?',
          text: 'Оповещения получают доверенные люди, которых вы выбрали заранее. Передача сигнала и видео зависит от доступности сети.'
        },
        { title: 'Где скачать приложение?', text: 'Для Android доступен установочный APK.', download: true }
      ]
    },
    article: 'Подробная статья об E-stream',
    contact: 'Поддержка'
  },
  [LangEnum.ENG]: {
    title: 'E-stream — Verifiable video recording',
    description: 'Record important events, save video remotely, and alert trusted people with SOS.',
    skip: 'Skip to content',
    nav: {
      label: 'Main navigation',
      how: 'How it works',
      presentation: 'Presentation',
      verify: 'Verification',
      language: 'Site language',
      signIn: 'Sign in',
      account: 'My profile',
      menu: 'Menu'
    },
    hero: {
      label: 'An app for emergency and verifiable video recording',
      title: 'Record to protect what matters',
      captions: {
        tunnel: { title: 'Emergency recording', text: 'When you need to show what happened.' },
        document: {
          title: 'Video record',
          text: 'Capture the signing. You can check whether the recording has changed.'
        },
        gesture: {
          title: 'Repeat the gesture on camera',
          text: 'Later, compare it with the server’s prompt.'
        },
        waterfront: { title: 'The scene around you', text: 'Capture the place as you found it.' }
      },
      download: 'Download for Android',
      verify: 'Verify a recording',
      play: 'Play demo',
      pause: 'Pause demo',
      resume: 'Resume demo',
      recorder: {
        title: 'Video Recorder',
        emergency: 'Emergency',
        verifiable: 'Verifiable',
        location: 'Share location',
        stop: 'Stop recording',
        shortcutLabel: 'SOS from the lock screen',
        shortcutGesture: 'Volume Down\u00a0×3'
      }
    },
    how: {
      title: 'Your recording uploads to the server as you film',
      text: 'Video is encoded continuously and saved in short segments. While you’re offline, new segments are saved on your phone and upload automatically once you’re back online.',
      serverLabel: 'Server',
      encoder: 'Encoding',
      recording: 'Video',
      awaitingParts: 'Waiting',
      signing: 'Signing',
      verifiable: 'Verifiable',
      allParts: 'All parts received',
      online: 'Streaming',
      readyToRecord: 'Ready to record',
      stopped: 'Recording stopped',
      offline: 'No connection',
      restored: 'Connection restored',
      waiting: 'Waiting to upload',
      demoLabel: 'Recording upload',
      play: 'Play animation',
      pause: 'Pause',
      resume: 'Resume',
      nextPhase: 'Next step',
      received: 'The server received the segment',
      backlogReceived: 'The server received the queued segments'
    },
    deck: {
      title: 'E-stream presentation',
      description: 'Follow a recording, see how SOS works, and explore access and team use cases.',
      open: 'Watch',
      close: 'Close presentation',
      loading: 'Loading presentation…',
      unavailable: 'The presentation could not load.',
      retry: 'Try again'
    },
    situations: {
      title: 'When a recording can help',
      items: [
        {
          title: 'On the road or somewhere unfamiliar',
          text: 'If a situation concerns you, document what is happening and alert someone you trust.'
        },
        {
          title: 'At work or in the field',
          text: 'Keep a record of work in progress, the condition of a site, or the details of an important meeting.'
        },
        {
          title: 'When you witness an event',
          text: 'Keep the original recording so you can review it later and verify where it came from.'
        }
      ]
    },
    verify: {
      title: 'Already have an E-stream recording?',
      text: 'Verify an MP4, an evidence package, or an MP4 link right in your browser.',
      action: 'Open verification'
    },
    faq: {
      title: 'Frequently asked questions',
      items: [
        {
          title: 'What does verification confirm?',
          text: 'It helps confirm a recording’s origin and whether the file matches the stored version. The circumstances of the event are assessed separately.'
        },
        {
          title: 'What if I lose my internet connection?',
          text: 'Recording can continue on the device. Uploaded segments remain in storage and the remaining segments resume uploading when the connection returns. You can check the status in the app.'
        },
        {
          title: 'Who gets an SOS alert?',
          text: 'Alerts go to the trusted people you selected in advance. The signal and video depend on an available connection.'
        },
        { title: 'Where can I get the app?', text: 'The Android app is available as an APK installer.', download: true }
      ]
    },
    article: 'An in-depth look at E-stream',
    contact: 'Support'
  },
  [LangEnum.ESP]: {
    title: 'E-stream — Grabación de vídeo verificable',
    description: 'Graba eventos importantes, guarda el vídeo de forma remota y avisa a tus contactos de confianza con SOS.',
    skip: 'Ir al contenido',
    nav: {
      label: 'Navegación principal',
      how: 'Cómo funciona',
      presentation: 'Presentación',
      verify: 'Verificación',
      language: 'Idioma del sitio',
      signIn: 'Iniciar sesión',
      account: 'Mi perfil',
      menu: 'Menú'
    },
    hero: {
      label: 'App para grabar en emergencias y crear vídeos verificables',
      title: 'Graba para proteger',
      captions: {
        tunnel: { title: 'Grabación de emergencia', text: 'Para cuando necesites mostrar lo que pasó.' },
        document: {
          title: 'Constancia en vídeo',
          text: 'Graba la firma. Podrás comprobar si la grabación ha cambiado.'
        },
        gesture: {
          title: 'Repite el gesto ante la cámara',
          text: 'Luego compáralo con lo que pidió el servidor.'
        },
        waterfront: { title: 'El entorno en vídeo', text: 'Graba el lugar tal como lo encontraste.' }
      },
      download: 'Descargar para Android',
      verify: 'Verificar grabación',
      play: 'Iniciar la demostración',
      pause: 'Pausar la demostración',
      resume: 'Reanudar la demostración',
      recorder: {
        title: 'Grabador de video',
        emergency: 'Emergencia',
        verifiable: 'Verificable',
        location: 'Compartir ubicación',
        stop: 'Detener grabación',
        shortcutLabel: 'SOS desde la pantalla de bloqueo',
        shortcutGesture: 'Bajar volumen\u00a0×3'
      }
    },
    how: {
      title: 'La grabación se envía al servidor mientras grabas',
      text: 'El vídeo se codifica de forma continua y se guarda en fragmentos cortos. Sin conexión, los fragmentos nuevos se guardan en el teléfono y se envían automáticamente cuando se restablece la conexión.',
      serverLabel: 'Servidor',
      encoder: 'Codificación',
      recording: 'Vídeo',
      awaitingParts: 'En espera',
      signing: 'Firmando',
      verifiable: 'Verificable',
      allParts: 'Todas las partes recibidas',
      online: 'Transmisión',
      readyToRecord: 'Listo para grabar',
      stopped: 'Grabación detenida',
      offline: 'Sin conexión',
      restored: 'Conexión restablecida',
      waiting: 'Pendientes de envío',
      demoLabel: 'Envío de la grabación',
      play: 'Reproducir animación',
      pause: 'Pausar',
      resume: 'Continuar',
      nextPhase: 'Siguiente paso',
      received: 'El servidor ha recibido el fragmento',
      backlogReceived: 'El servidor ha recibido los fragmentos pendientes'
    },
    deck: {
      title: 'Presentación de E-stream',
      description: 'El recorrido de una grabación, el modo SOS, los permisos y el uso en equipos.',
      open: 'Ver',
      close: 'Cerrar presentación',
      loading: 'Cargando presentación…',
      unavailable: 'No se pudo cargar la presentación.',
      retry: 'Reintentar'
    },
    situations: {
      title: 'Cuándo puede ayudar una grabación',
      items: [
        {
          title: 'De viaje o en un lugar desconocido',
          text: 'Si algo te inquieta, documenta lo que sucede y avisa a alguien de confianza.'
        },
        {
          title: 'En el trabajo o sobre el terreno',
          text: 'Deja constancia de los trabajos en curso, del estado de un lugar o de los detalles de una reunión importante.'
        },
        { title: 'Cuando presencias un suceso', text: 'Conserva la grabación original para consultarla y verificar su origen más tarde.' }
      ]
    },
    verify: {
      title: '¿Ya tienes una grabación de E-stream?',
      text: 'Verifica un MP4, un paquete de evidencias o un enlace a un MP4 en el navegador.',
      action: 'Abrir verificación'
    },
    faq: {
      title: 'Preguntas frecuentes',
      items: [
        {
          title: '¿Qué confirma la verificación?',
          text: 'Ayuda a confirmar el origen de la grabación y si el archivo coincide con la versión guardada. Las circunstancias del suceso se evalúan por separado.'
        },
        {
          title: '¿Qué pasa si pierdo la conexión a internet?',
          text: 'La grabación puede continuar en el dispositivo. Los fragmentos ya subidos se conservan y la carga de los restantes se reanuda cuando vuelve la conexión. Puedes consultar el estado en la aplicación.'
        },
        {
          title: '¿Quién recibe el aviso SOS?',
          text: 'Los avisos llegan a los contactos de confianza que elegiste de antemano. El envío de la señal y del vídeo depende de la conexión.'
        },
        { title: '¿Dónde descargo la aplicación?', text: 'La aplicación para Android está disponible como instalador APK.', download: true }
      ]
    },
    article: 'Artículo en profundidad sobre E-stream',
    contact: 'Soporte'
  },
  [LangEnum.EST]: {
    title: 'E-stream — kontrollitav videosalvestus',
    description: 'Salvesta olulisi sündmusi, hoia videoid kaughoidlas ja teavita SOS-režiimis usaldusisikuid.',
    skip: 'Liigu sisu juurde',
    nav: {
      label: 'Peamenüü',
      how: 'Kuidas see töötab',
      presentation: 'Esitlus',
      verify: 'Kontrollimine',
      language: 'Veebilehe keel',
      signIn: 'Logi sisse',
      account: 'Minu profiil',
      menu: 'Menüü'
    },
    hero: {
      label: 'Rakendus hädaolukordadeks ja tõendatavaks videosalvestuseks',
      title: 'Salvesta, et kaitsta',
      captions: {
        tunnel: { title: 'Hädaolukorra salvestus', text: 'Kui on vaja näidata, mis juhtus.' },
        document: {
          title: 'Videodokument',
          text: 'Jäädvusta allkirjastamine. Saad kontrollida, kas salvestist on muudetud.'
        },
        gesture: {
          title: 'Tee žest kaamera ees',
          text: 'Hiljem saad seda serveri juhisega võrrelda.'
        },
        waterfront: { title: 'Ümbrus kaadris', text: 'Jäädvusta koht sellisena, nagu sa seda nägid.' }
      },
      download: 'Laadi alla Androidile',
      verify: 'Kontrolli salvestist',
      play: 'Käivita esitlus',
      pause: 'Peata esitlus',
      resume: 'Jätka esitlust',
      recorder: {
        title: 'Videosalvesti',
        emergency: 'Hädaolukord',
        verifiable: 'Tõendatav',
        location: 'Jaga asukohta',
        stop: 'Peata salvestamine',
        shortcutLabel: 'SOS lukustuskuvalt',
        shortcutGesture: 'Helitugevus alla\u00a0×3'
      }
    },
    how: {
      title: 'Salvestis saadetakse serverisse filmimise ajal',
      text: 'Video kodeeritakse pidevalt ja salvestatakse lühikeste lõikudena. Ühenduse puudumisel salvestatakse uued lõigud telefoni ja saadetakse ühenduse taastudes automaatselt.',
      serverLabel: 'Server',
      encoder: 'Kodeerimine',
      recording: 'Video',
      awaitingParts: 'Ootel',
      signing: 'Allkirjastamine',
      verifiable: 'Kontrollitav',
      allParts: 'Kõik osad saadud',
      online: 'Edastamine',
      readyToRecord: 'Salvestamiseks valmis',
      stopped: 'Salvestamine peatatud',
      offline: 'Ühendus puudub',
      restored: 'Ühendus taastus',
      waiting: 'Ootavad saatmist',
      demoLabel: 'Salvestise saatmine',
      play: 'Käivita animatsioon',
      pause: 'Peata',
      resume: 'Jätka',
      nextPhase: 'Järgmine etapp',
      received: 'Server sai lõigu kätte',
      backlogReceived: 'Server sai ootel olnud lõigud kätte'
    },
    deck: {
      title: 'E-streami esitlus',
      description: 'Salvestise teekond, SOS-režiim, ligipääs ja kasutusvõimalused meeskondadele.',
      open: 'Vaata',
      close: 'Sulge esitlus',
      loading: 'Esitlus laadib…',
      unavailable: 'Esitlust ei õnnestunud laadida.',
      retry: 'Proovi uuesti'
    },
    situations: {
      title: 'Millal võib salvestis aidata',
      items: [
        { title: 'Teel või tundmatus kohas', text: 'Kui olukord teeb muret, jäädvusta toimuv ja anna sellest usaldusisikule teada.' },
        { title: 'Tööl või välitöödel', text: 'Jäädvusta töö edenemine, objekti seisukord või olulise kohtumise üksikasjad.' },
        {
          title: 'Kui oled sündmuse tunnistaja',
          text: 'Hoia algne salvestis alles, et saaksid seda hiljem vaadata ja selle päritolu kontrollida.'
        }
      ]
    },
    verify: {
      title: 'Kas sul on juba E-streami salvestis?',
      text: 'Kontrolli MP4-faili, tõendipaketti või MP4-linki otse brauseris.',
      action: 'Ava kontrollimine'
    },
    faq: {
      title: 'Korduma kippuvad küsimused',
      items: [
        {
          title: 'Mida kontrollimine kinnitab?',
          text: 'See aitab kinnitada salvestise päritolu ja kontrollida, kas fail vastab talletatud versioonile. Sündmuse asjaolusid hinnatakse eraldi.'
        },
        {
          title: 'Mis juhtub, kui võrguühendus katkeb?',
          text: 'Salvestamine võib seadmes jätkuda. Üles laaditud osad jäävad hoidlasse ja ülejäänute üleslaadimine jätkub ühenduse taastumisel. Olekut näed rakenduses.'
        },
        {
          title: 'Kes saab SOS-teate?',
          text: 'Teate saavad sinu varem valitud usaldusisikud. Signaali ja video edastamine sõltub võrguühendusest.'
        },
        { title: 'Kust saab rakenduse alla laadida?', text: 'Androidi rakendus on saadaval APK-paigaldusfailina.', download: true }
      ]
    },
    article: 'Põhjalik artikkel E-streamist',
    contact: 'Kasutajatugi'
  },
  [LangEnum.ARM]: {
    title: 'E-stream — Ստուգելի տեսագրություն',
    description: 'Նկարահանեք կարևոր իրադարձությունները, պահեք տեսագրությունները հեռակա և SOS ռեժիմով տեղեկացրեք վստահելի մարդկանց։',
    skip: 'Անցնել բովանդակությանը',
    nav: {
      label: 'Հիմնական նավարկում',
      how: 'Ինչպես է աշխատում',
      presentation: 'Ներկայացում',
      verify: 'Ստուգում',
      language: 'Կայքի լեզուն',
      signIn: 'Մուտք գործել',
      account: 'Իմ պրոֆիլը',
      menu: 'Ընտրացանկ'
    },
    hero: {
      label: 'Արտակարգ և ստուգելի տեսագրման հավելված',
      title: 'Տեսագրեք ու պաշտպանեք',
      captions: {
        tunnel: { title: 'Արտակարգ տեսագրում', text: 'Երբ կարևոր է ցույց տալ, թե ինչ է տեղի ունեցել։' },
        document: {
          title: 'Տեսափաստաթուղթ',
          text: 'Տեսագրեք ստորագրման պահը։ Կարող եք ստուգել՝ արդյոք տեսագրությունը փոփոխվել է։'
        },
        gesture: {
          title: 'Կրկնեք ժեստը տեսախցիկի առջև',
          text: 'Հետո այն կարելի է համեմատել սերվերի ցուցման հետ։'
        },
        waterfront: { title: 'Տեղանքը կադրում', text: 'Նկարահանեք վայրն այնպես, ինչպես այն տեսաք։' }
      },
      download: 'Ներբեռնել Android-ի համար',
      verify: 'Ստուգել տեսագրությունը',
      play: 'Սկսել ցուցադրումը',
      pause: 'Դադարեցնել ցուցադրումը',
      resume: 'Շարունակել ցուցադրումը',
      recorder: {
        title: 'Տեսաձայնագրիչ',
        emergency: 'Արտակարգ',
        verifiable: 'Ստուգելի',
        location: 'Փոխանցել տեղադրությունը',
        stop: 'Դադարեցնել ձայնագրումը',
        shortcutLabel: 'SOS՝ կողպված էկրանից',
        shortcutGesture: 'Իջեցնել ձայնը\u00a0×3'
      }
    },
    how: {
      title: 'Տեսագրությունն ուղարկվում է սերվեր նկարահանման ընթացքում',
      text: 'Տեսանյութը կոդավորվում է անընդհատ և պահվում կարճ հատվածներով։ Կապի բացակայության դեպքում նոր հատվածները պահվում են հեռախոսում և ավտոմատ ուղարկվում կապը վերականգնվելուն պես։',
      serverLabel: 'Սերվեր',
      encoder: 'Կոդավորում',
      recording: 'Տեսանյութ',
      awaitingParts: 'Սպասում',
      signing: 'Ստորագրում',
      verifiable: 'Ստուգելի է',
      allParts: 'Բոլոր մասերն ստացվել են',
      online: 'Հեռարձակում',
      readyToRecord: 'Պատրաստ է տեսագրման',
      stopped: 'Տեսագրումը դադարեցվել է',
      offline: 'Կապ չկա',
      restored: 'Կապը վերականգնվել է',
      waiting: 'Սպասում են ուղարկման',
      demoLabel: 'Տեսագրության փոխանցում',
      play: 'Միացնել անիմացիան',
      pause: 'Դադար',
      resume: 'Շարունակել',
      nextPhase: 'Հաջորդ փուլ',
      received: 'Սերվերը ստացել է հատվածը',
      backlogReceived: 'Սերվերը ստացել է կուտակված հատվածները'
    },
    deck: {
      title: 'E-stream-ի ներկայացումը',
      description: 'Տեսագրության ընթացքը, SOS ռեժիմը, հասանելիությունը և կիրառումը թիմերում։',
      open: 'Դիտել',
      close: 'Փակել ներկայացումը',
      loading: 'Ներկայացումը բեռնվում է…',
      unavailable: 'Չհաջողվեց բեռնել ներկայացումը։',
      retry: 'Կրկին փորձել'
    },
    situations: {
      title: 'Երբ տեսագրությունը կարող է օգնել',
      items: [
        {
          title: 'Ճանապարհին կամ անծանոթ վայրում',
          text: 'Եթե իրավիճակը մտահոգում է, նկարահանեք տեղի ունեցածը և տեղեկացրեք վստահելի մարդու։'
        },
        { title: 'Աշխատավայրում կամ տեղում', text: 'Պահպանեք աշխատանքների ընթացքը, տարածքի վիճակը կամ կարևոր հանդիպման մանրամասները։' },
        {
          title: 'Երբ իրադարձության ականատես եք',
          text: 'Պահեք սկզբնական տեսագրությունը՝ հետագայում այն դիտելու և դրա ծագումը ստուգելու համար։'
        }
      ]
    },
    verify: {
      title: 'Արդեն ունե՞ք E-stream տեսագրություն։',
      text: 'Ստուգեք MP4 ֆայլը, ապացույցների փաթեթը կամ MP4-ի հղումը հենց դիտարկիչում։',
      action: 'Անցնել ստուգմանը'
    },
    faq: {
      title: 'Հաճախ տրվող հարցեր',
      items: [
        {
          title: 'Ի՞նչ է հաստատում ստուգումը։',
          text: 'Այն օգնում է հաստատել տեսագրության ծագումը և պարզել՝ արդյոք ֆայլը համապատասխանում է պահված տարբերակին։ Իրադարձության հանգամանքները գնահատվում են առանձին։'
        },
        {
          title: 'Ի՞նչ կլինի, եթե ինտերնետ կապը կտրվի։',
          text: 'Տեսագրությունը կարող է շարունակվել սարքում։ Արդեն վերբեռնված մասերը կմնան պահոցում, իսկ մյուս մասերի փոխանցումը կվերսկսվի կապի վերականգնման դեպքում։ Կարգավիճակը տեսանելի է հավելվածում։'
        },
        {
          title: 'Ո՞վ կստանա SOS ծանուցումը։',
          text: 'Ծանուցումները ստանում են նախապես ընտրված վստահելի մարդիկ։ Ազդանշանի ու տեսանյութի փոխանցումը կախված է ցանցի հասանելիությունից։'
        },
        { title: 'Որտեղի՞ց ներբեռնել հավելվածը։', text: 'Android-ի հավելվածը հասանելի է APK տեղադրման ֆայլով։', download: true }
      ]
    },
    article: 'Մանրամասն հոդված E-stream-ի մասին',
    contact: 'Աջակցություն'
  }
};
