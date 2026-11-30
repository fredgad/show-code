import type { LangTextI } from '@shared/interfaces';

const label = (ENG: string, RUS: string, ESP: string, EST: string, ARM: string): LangTextI => ({ ENG, RUS, ESP, EST, ARM });

export const mobileAnalyticsText = {
  overallActivity: label('Overall activity', 'Общая активность', 'Actividad general', 'Üldine tegevus', 'Ընդհանուր ակտիվություն'),
  exclusionsTab: label('Exclusions', 'Исключения', 'Exclusiones', 'Välistused', 'Բացառումներ'),
  allTime: label('All time', 'За всё время', 'Todo el período', 'Kogu aeg', 'Ամբողջ ժամանակահատվածը'),
  appOpens: label('App opens', 'Открытия приложения', 'Aperturas de la app', 'Rakenduse avamised', 'Հավելվածի բացումներ'),
  appRecordings: label('Recordings received by the server', 'Записи, дошедшие до сервера', 'Grabaciones recibidas por el servidor', 'Serverisse jõudnud salvestised', 'Սերվերին հասած ձայնագրություններ'),
  opensByPlatform: label('Opens by platform', 'Открытия по платформам', 'Aperturas por plataforma', 'Avamised platvormi järgi', 'Բացումներ ըստ հարթակի'),
  android: label('Android', 'Android', 'Android', 'Android', 'Android'),
  ios: label('iOS', 'iOS', 'iOS', 'iOS', 'iOS'),
  recordingMethods: label('How people recorded', 'Как записывали', 'Cómo grabaron', 'Kuidas salvestati', 'Ինչպես են ձայնագրել'),
  recordingType: label('Recording type', 'Тип записи', 'Tipo de grabación', 'Salvestise tüüp', 'Ձայնագրման տեսակ'),
  recordingLive: label('With a broadcast', 'С трансляцией', 'Con transmisión', 'Otseülekandega', 'Ուղիղ հեռարձակմամբ'),
  recordingUpload: label('Upload only', 'Только загрузка', 'Solo subida', 'Ainult üleslaadimine', 'Միայն վերբեռնում'),
  emergency: label('Emergency', 'Экстренная', 'Emergencia', 'Hädaolukord', 'Արտակարգ'),
  evidence: label('Evidence', 'Доказательная', 'De evidencia', 'Tõendusmaterjal', 'Ապացուցողական'),
  other: label('Other', 'Другой тип', 'Otro tipo', 'Muu tüüp', 'Այլ տեսակ'),
  excludedAccounts: label('Excluded accounts', 'Исключённые аккаунты', 'Cuentas excluidas', 'Välistatud kontod', 'Բացառված հաշիվներ'),
  noExclusions: label('All accounts are included.', 'В отчёте учитываются все аккаунты.', 'Se incluyen todas las cuentas.', 'Kõik kontod on kaasatud.', 'Բոլոր հաշիվները ներառված են։'),
  includeAccount: label('Include in report', 'Вернуть в отчёт', 'Incluir en el informe', 'Kaasa aruandesse', 'Ներառել հաշվետվության մեջ'),
  excludeAccount: label('Exclude from report', 'Исключить из отчёта', 'Excluir del informe', 'Välista aruandest', 'Բացառել հաշվետվությունից'),
  accountExcluded: label('Excluded', 'Исключён', 'Excluida', 'Välistatud', 'Բացառված է'),
};
