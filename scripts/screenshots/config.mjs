// Configuration for the store screenshot flow (scripts/screenshots/run.mjs).
//
// Everything that depends on Gemini's DOM or on the extension's DOM lives in
// SELECTORS below, so when Google changes Gemini's markup there is exactly one
// place to fix. Selectors use Puppeteer syntax:
//   - plain CSS for Gemini's own page,
//   - "plasmo-csui >>> <css>" to reach into the extension's shadow root
//     (Plasmo mounts the content-script UI in <plasmo-csui> with a shadow root).
//
// None of the Gemini selectors could be verified without a signed-in session,
// so they are marked TODO. If one is wrong, run.mjs prints which key failed;
// open DevTools in the headed window, find the element and update it here.

export const SELECTORS = {
  gemini: {
    // TODO(verify): an element that only exists when a Google account is signed
    // in to Gemini. The conversation list is a good candidate; the extension's
    // own geminiDom.ts relies on [data-test-id="conversation"] items.
    signedIn: '[data-test-id="side-nav"], side-navigation, [data-test-id="conversation"]',
    // TODO(verify): the "Sign in" button Gemini shows to signed-out visitors.
    signedOut: 'a[href*="accounts.google.com/ServiceLogin"], a[href*="accounts.google.com/v3/signin"]',
    // Native conversation rows and their title element. Taken from the
    // extension's own src/lib/geminiDom.ts (keep in sync). The flow rewrites
    // these titles to demo titles so the owner's real chats never appear.
    conversationRow: '[data-test-id="conversation"], .conversation',
    conversationTitle:
      '[data-test-id="conversation-title"], .gds-label-l, .conversation-title-text, .conversation-title, h3',
    // TODO(verify): anything else that shows personal info (greeting with the
    // owner's first name, account avatar, Gems list). These get blurred
    // before every screenshot. Review the output anyway before uploading.
    personalInfo: [
      'a[aria-label*="Google Account"]',
      'a[href*="accounts.google.com/SignOutOptions"]',
      '[data-test-id="bard-greeting"], .greeting-title, .greeting'
    ]
  },
  extension: {
    // TODO(verify): the round "Open Folder Organizer" button (SidebarButton.tsx,
    // lucide PanelRight icon).
    openOrganizer: "plasmo-csui >>> button:has(svg.lucide-panel-right)",
    // Tab buttons in TabBar.tsx carry data-tab-button. Order: folders, bookmarks,
    // account, settings (see TabBar.tsx).
    tabButtons: "plasmo-csui >>> [data-tab-button]",
    // TODO(verify): first text input in the open panel is the search box in
    // FoldersTab.tsx / BookmarksTab.tsx.
    searchInput: 'plasmo-csui >>> input[type="text"], plasmo-csui >>> input:not([type])',
    // TODO(verify): the create-folder button next to the search box
    // (FoldersTab.tsx, lucide FolderPlus icon).
    createFolderButton: "plasmo-csui >>> button:has(svg.lucide-folder-plus)",
    // TODO(verify): the text input inside CreateFolderModal.tsx.
    modalInput: 'plasmo-csui >>> [data-modal-overlay="true"] input',
    // "Add to folder" button that the extension injects into each native
    // conversation row (FOLDER_BUTTON_CLASS in injectSidebarActionButtons.ts).
    // It lives in Gemini's light DOM, not in the shadow root.
    addToFolderButton: "button.gemfolders-organizer-folder-btn",
    // Any open modal (ModalManager.tsx renders an overlay with this attribute).
    modalOverlay: 'plasmo-csui >>> [data-modal-overlay="true"]'
  }
}

// Store languages -> value written to settings.language in
// chrome.storage.local["gemfolders-organizer-settings"].
// TODO(pt-BR/fr/ja): the extension only ships en/es/de/tr today (src/lib/i18n.ts)
// and falls back to English for unknown codes. Check the codes the new
// dictionaries use once they land ("pt" vs "pt-BR").
export const EXTENSION_LANGUAGE = {
  en: "en",
  es: "es",
  de: "de",
  tr: "tr",
  "pt-BR": "pt",
  fr: "fr",
  ja: "ja"
}

export const STORE_LANGUAGES = Object.keys(EXTENSION_LANGUAGE)

// Neutral demo content, created by the flow. Never the owner's real chats.
// Chat URLs point to made-up IDs; they are only rendered as links.
const demo = (folders, chats, extraFolder, bookmarks, search) => ({
  folders,
  chats,
  extraFolder,
  bookmarks,
  search
})

export const DEMO = {
  en: demo(
    ["Work", "Research", "Travel plans", "Recipes"],
    [
      ["Q3 roadmap draft", "Meeting notes summary", "Email to the design team"],
      ["Solar panel efficiency", "History of the printing press"],
      ["Lisbon 3-day itinerary", "Packing list for Japan"],
      ["Weeknight pasta ideas", "Sourdough starter tips"]
    ],
    "Side projects",
    ["Lisbon 3-day itinerary", "Q3 roadmap draft", "Sourdough starter tips"],
    "trip"
  ),
  es: demo(
    ["Trabajo", "Investigación", "Planes de viaje", "Recetas"],
    [
      ["Borrador de la hoja de ruta Q3", "Resumen de la reunión", "Correo al equipo de diseño"],
      ["Eficiencia de paneles solares", "Historia de la imprenta"],
      ["Itinerario de 3 días en Lisboa", "Lista de equipaje para Japón"],
      ["Ideas de pasta rápida", "Consejos para masa madre"]
    ],
    "Proyectos personales",
    ["Itinerario de 3 días en Lisboa", "Borrador de la hoja de ruta Q3", "Consejos para masa madre"],
    "viaje"
  ),
  de: demo(
    ["Arbeit", "Recherche", "Reisepläne", "Rezepte"],
    [
      ["Entwurf Q3-Roadmap", "Zusammenfassung Meeting", "E-Mail an das Designteam"],
      ["Wirkungsgrad von Solarmodulen", "Geschichte des Buchdrucks"],
      ["Lissabon in 3 Tagen", "Packliste für Japan"],
      ["Schnelle Pasta-Ideen", "Tipps für Sauerteig"]
    ],
    "Nebenprojekte",
    ["Lissabon in 3 Tagen", "Entwurf Q3-Roadmap", "Tipps für Sauerteig"],
    "Lissabon"
  ),
  tr: demo(
    ["İş", "Araştırma", "Seyahat planları", "Tarifler"],
    [
      ["Q3 yol haritası taslağı", "Toplantı notları özeti", "Tasarım ekibine e-posta"],
      ["Güneş paneli verimliliği", "Matbaanın tarihi"],
      ["3 günlük Lizbon planı", "Japonya için bavul listesi"],
      ["Pratik makarna fikirleri", "Ekşi maya ipuçları"]
    ],
    "Yan projeler",
    ["3 günlük Lizbon planı", "Q3 yol haritası taslağı", "Ekşi maya ipuçları"],
    "Lizbon"
  ),
  "pt-BR": demo(
    ["Trabalho", "Pesquisa", "Planos de viagem", "Receitas"],
    [
      ["Rascunho do roadmap do 3º tri", "Resumo da reunião", "E-mail para o time de design"],
      ["Eficiência de painéis solares", "História da imprensa"],
      ["Roteiro de 3 dias em Lisboa", "Lista de bagagem para o Japão"],
      ["Ideias de massa rápida", "Dicas de fermento natural"]
    ],
    "Projetos paralelos",
    ["Roteiro de 3 dias em Lisboa", "Rascunho do roadmap do 3º tri", "Dicas de fermento natural"],
    "Lisboa"
  ),
  fr: demo(
    ["Travail", "Recherche", "Voyages", "Recettes"],
    [
      ["Brouillon de la feuille de route T3", "Résumé de réunion", "E-mail à l'équipe design"],
      ["Rendement des panneaux solaires", "Histoire de l'imprimerie"],
      ["Lisbonne en 3 jours", "Valise pour le Japon"],
      ["Idées de pâtes rapides", "Astuces pour le levain"]
    ],
    "Projets perso",
    ["Lisbonne en 3 jours", "Brouillon de la feuille de route T3", "Astuces pour le levain"],
    "Lisbonne"
  ),
  ja: demo(
    ["仕事", "リサーチ", "旅行の計画", "レシピ"],
    [
      ["第3四半期ロードマップ案", "会議メモの要約", "デザインチームへのメール"],
      ["太陽光パネルの効率", "活版印刷の歴史"],
      ["リスボン3日間の旅程", "日本旅行の持ち物リスト"],
      ["平日の簡単パスタ", "サワードウ種のコツ"]
    ],
    "個人プロジェクト",
    ["リスボン3日間の旅程", "第3四半期ロードマップ案", "サワードウ種のコツ"],
    "リスボン"
  )
}

// Captions drawn above each framed screenshot, plus promo-tile / marquee copy.
export const CAPTIONS = {
  en: {
    folders: ["Folders for your Gemini chats", "Folders and subfolders right in Gemini's sidebar"],
    addChat: ["Organize in seconds", "Add chats to folders or drag & drop them"],
    search: ["Find any chat instantly", "Search across folders and bookmarks"],
    bookmarks: ["Bookmark what matters", "Your most-used chats, one click away"],
    pro: ["Go unlimited with Pro", "Lifetime $29.99 or Monthly $3.99 · 7-day free trial"],
    tile: "Folders, bookmarks & search for Gemini",
    marquee: ["Organize your Gemini chats", "Folders, subfolders, bookmarks and search, built into Gemini's sidebar."]
  },
  es: {
    folders: ["Carpetas para tus chats de Gemini", "Carpetas y subcarpetas en la barra lateral de Gemini"],
    addChat: ["Organiza en segundos", "Añade chats a carpetas o arrástralos y suéltalos"],
    search: ["Encuentra cualquier chat al instante", "Busca en carpetas y marcadores"],
    bookmarks: ["Guarda lo importante", "Tus chats más usados, a un clic"],
    pro: ["Sin límites con Pro", "De por vida 29,99 $ o mensual 3,99 $ · prueba gratis de 7 días"],
    tile: "Carpetas, marcadores y búsqueda para Gemini",
    marquee: ["Organiza tus chats de Gemini", "Carpetas, subcarpetas, marcadores y búsqueda en la barra lateral de Gemini."]
  },
  de: {
    folders: ["Ordner für deine Gemini-Chats", "Ordner und Unterordner direkt in Geminis Seitenleiste"],
    addChat: ["In Sekunden sortiert", "Chats zu Ordnern hinzufügen oder per Drag & Drop verschieben"],
    search: ["Jeden Chat sofort finden", "Suche über Ordner und Lesezeichen"],
    bookmarks: ["Wichtiges als Lesezeichen", "Deine meistgenutzten Chats, einen Klick entfernt"],
    pro: ["Unbegrenzt mit Pro", "Lifetime 29,99 $ oder monatlich 3,99 $ · 7 Tage gratis testen"],
    tile: "Ordner, Lesezeichen & Suche für Gemini",
    marquee: ["Ordne deine Gemini-Chats", "Ordner, Unterordner, Lesezeichen und Suche, direkt in Geminis Seitenleiste."]
  },
  tr: {
    folders: ["Gemini sohbetleriniz için klasörler", "Klasörler ve alt klasörler doğrudan Gemini kenar çubuğunda"],
    addChat: ["Saniyeler içinde düzenleyin", "Sohbetleri klasörlere ekleyin ya da sürükleyip bırakın"],
    search: ["Her sohbeti anında bulun", "Klasörlerde ve yer imlerinde arayın"],
    bookmarks: ["Önemli olanı işaretleyin", "En sık kullandığınız sohbetler tek tık uzağınızda"],
    pro: ["Pro ile sınırsız", "Ömür boyu 29,99 $ ya da aylık 3,99 $ · 7 gün ücretsiz deneme"],
    tile: "Gemini için klasörler, yer imleri ve arama",
    marquee: ["Gemini sohbetlerinizi düzenleyin", "Klasörler, alt klasörler, yer imleri ve arama, Gemini kenar çubuğunda."]
  },
  "pt-BR": {
    folders: ["Pastas para seus chats do Gemini", "Pastas e subpastas na barra lateral do Gemini"],
    addChat: ["Organize em segundos", "Adicione chats a pastas ou arraste e solte"],
    search: ["Encontre qualquer chat na hora", "Busque em pastas e favoritos"],
    bookmarks: ["Favorite o que importa", "Seus chats mais usados a um clique"],
    pro: ["Sem limites com o Pro", "Vitalício US$ 29,99 ou mensal US$ 3,99 · teste grátis de 7 dias"],
    tile: "Pastas, favoritos e busca para o Gemini",
    marquee: ["Organize seus chats do Gemini", "Pastas, subpastas, favoritos e busca na barra lateral do Gemini."]
  },
  fr: {
    folders: ["Des dossiers pour vos chats Gemini", "Dossiers et sous-dossiers dans la barre latérale de Gemini"],
    addChat: ["Rangez en quelques secondes", "Ajoutez des chats aux dossiers ou glissez-déposez-les"],
    search: ["Retrouvez n'importe quel chat", "Recherche dans les dossiers et favoris"],
    bookmarks: ["Gardez l'essentiel en favoris", "Vos chats préférés à portée de clic"],
    pro: ["Sans limites avec Pro", "À vie 29,99 $ ou mensuel 3,99 $ · essai gratuit de 7 jours"],
    tile: "Dossiers, favoris et recherche pour Gemini",
    marquee: ["Organisez vos chats Gemini", "Dossiers, sous-dossiers, favoris et recherche dans la barre latérale de Gemini."]
  },
  ja: {
    folders: ["Gemini のチャットをフォルダで整理", "Gemini のサイドバーにフォルダとサブフォルダ"],
    addChat: ["数秒で整理", "チャットをフォルダに追加、ドラッグ＆ドロップにも対応"],
    search: ["どのチャットもすぐ見つかる", "フォルダとブックマークを横断検索"],
    bookmarks: ["大事なチャットをブックマーク", "よく使うチャットにワンクリックで"],
    pro: ["Pro で無制限に", "買い切り 29.99 ドル / 月額 3.99 ドル · 7 日間無料トライアル"],
    tile: "Gemini にフォルダ・ブックマーク・検索を",
    marquee: ["Gemini のチャットを整理しよう", "フォルダ、サブフォルダ、ブックマーク、検索を Gemini のサイドバーに。"]
  }
}

// Gradient palettes for the framing step (generated in CSS, no images).
export const GRADIENTS = [
  ["#4f46e5", "#7c3aed", "#db2777"],
  ["#0ea5e9", "#6366f1", "#8b5cf6"],
  ["#059669", "#0ea5e9", "#6366f1"],
  ["#f59e0b", "#ef4444", "#8b5cf6"],
  ["#1e3a8a", "#4f46e5", "#0ea5e9"]
]
