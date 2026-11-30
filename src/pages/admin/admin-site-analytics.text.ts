import type { LangTextI } from '@shared/interfaces';

const label = (ENG: string, RUS: string, ESP: string, EST: string, ARM: string): LangTextI => ({ ENG, RUS, ESP, EST, ARM });

export const siteAnalyticsText = {
  reportPeriod: label('Period', 'Период', 'Periodo', 'Periood', 'Ժամանակահատված'),
  lastWeek: label('Last 7 days', 'Последние 7 дней', 'Últimos 7 días', 'Viimased 7 päeva', 'Վերջին 7 օրը'),
  lastMonth: label('Last 30 days', 'Последние 30 дней', 'Últimos 30 días', 'Viimased 30 päeva', 'Վերջին 30 օրը'),
  excludeBrowser: label('Exclude this browser', 'Не учитывать этот браузер', 'Excluir este navegador', 'Välista see brauser', 'Չհաշվել այս դիտարկիչը'),
  preferenceFailed: label('Could not save the browser preference.', 'Не удалось сохранить настройку браузера.', 'No se pudo guardar la preferencia del navegador.', 'Brauseri eelistust ei saanud salvestada.', 'Չհաջողվեց պահպանել դիտարկիչի կարգավորումը։'),
  landingVisits: label('Homepage visits', 'Визиты на главную', 'Visitas a la página de inicio', 'Avalehe külastused', 'Գլխավոր էջի այցելություններ'),
  visibleTime: label('Average time with the page visible', 'Среднее время в видимой вкладке', 'Tiempo medio con la página visible', 'Keskmine aeg nähtaval lehel', 'Էջի տեսանելիության միջին տևողությունը'),
  downloadVisits: label('Visits with a download click', 'Визиты с кликом на скачивание', 'Visitas con clic de descarga', 'Allalaadimisklikiga külastused', 'Ներբեռնման սեղմումով այցելություններ'),
  visitsByDay: label('Daily visits (UTC)', 'Визиты по дням (UTC)', 'Visitas por día (UTC)', 'Külastused päevade kaupa (UTC)', 'Այցելություններ ըստ օրերի (UTC)'),
  devices: label('Device types', 'Типы устройств', 'Tipos de dispositivo', 'Seadmetüübid', 'Սարքերի տեսակները'),
  desktop: label('Computer', 'Компьютер', 'Ordenador', 'Arvuti', 'Համակարգիչ'),
  phone: label('Phone', 'Телефон', 'Teléfono', 'Telefon', 'Հեռախոս'),
  tablet: label('Tablet', 'Планшет', 'Tableta', 'Tahvelarvuti', 'Պլանշետ'),
  actionVisits: label('Visits with an action', 'Визиты с действием', 'Visitas con una acción', 'Tegevusega külastused', 'Գործողությամբ այցելություններ'),
  download: label('Download Android APK', 'Скачивание APK для Android', 'Descargar APK para Android', 'Androidi APK allalaadimine', 'Android-ի APK-ի ներբեռնում'),
  landingSections: label('Homepage sections', 'Блоки главной страницы', 'Secciones de inicio', 'Avalehe jaotised', 'Գլխավոր էջի բաժինները'),
  sectionName: label('Section', 'Блок', 'Sección', 'Jaotis', 'Բաժին'),
  sectionViews: label('Visited', 'Блок был виден', 'Sección visible', 'Jaotis oli nähtav', 'Բաժինը տեսանելի էր'),
  lastSection: label('Last section', 'Последний блок', 'Última sección', 'Viimane jaotis', 'Վերջին բաժին'),
  lastSectionNote: label('Last visible section on visits with no download click and 30 minutes of inactivity.', 'Последний видимый блок в визитах без клика на скачивание после 30 минут без активности.', 'Última sección visible en visitas sin clic de descarga y con 30 minutos de inactividad.', 'Viimane nähtav jaotis külastustel, kus polnud allalaadimisklikki ja tegevust 30 minutit.', 'Վերջին տեսանելի բաժինը այն այցելություններում, որոնցում չի սեղմվել ներբեռնումը և 30 րոպե ակտիվություն չի եղել։'),
  hero: label('First screen', 'Первый экран', 'Primera pantalla', 'Avavaade', 'Առաջին էկրան'),
  how: label('How it works', 'Как это работает', 'Cómo funciona', 'Kuidas see töötab', 'Ինչպես է աշխատում'),
  presentation: label('Presentation', 'Презентация', 'Presentación', 'Esitlus', 'Շնորհանդես'),
  situations: label('Use cases', 'Сценарии', 'Casos de uso', 'Kasutusjuhud', 'Օգտագործման դեպքեր'),
  verify: label('Recording verification', 'Проверка записи', 'Verificación de grabación', 'Salvestise kontroll', 'Ձայնագրության ստուգում'),
  faq: label('FAQ', 'Частые вопросы', 'Preguntas frecuentes', 'KKK', 'Հաճախակի հարցեր'),
  noVisits: label('Data will appear after people visit the homepage.', 'Данные появятся после визитов на главную страницу.', 'Los datos aparecerán tras las primeras visitas a la página de inicio.', 'Andmed ilmuvad pärast avalehe külastusi.', 'Տվյալները կհայտնվեն գլխավոր էջի այցելություններից հետո։'),
};
