/**
 * All user-facing UI copy, per language. Scale/chord/instrument/key-quality
 * names live separately in ./labels.ts (they're looked up by value, not by
 * a fixed UI slot). Everything here is plain data — no JSX — so it can be
 * consumed identically by every component; HelpModal parses the `**bold**`
 * markdown-style markers itself.
 */
import type { Language } from './language'

export interface HelpSection {
  heading: string
  body?: string
  items?: string[]
  highlight?: boolean
}

export interface UIStrings {
  appTitle: string
  helpButton: string

  /** Primary navigation: the two big screens */
  nav: {
    chords: string
    scales: string
  }

  /** Shared bits reused by both screens (position switcher, play bar, audio status) */
  controlPanel: {
    audioReady: string
    audioLoading: string
    play: string
    playing: string
    selectionLabel: (modeLabel: string, root: string, typeLabel: string) => string
    selectionPositionSuffix: (index: number) => string
    notesLabel: (notes: string[]) => string
    modeScale: string
    modeChord: string
    positionLabel: string
    positionWholeNeckStatus: string
    positionFretsStatus: (start: number, end: number) => string
    positionWholeNeckButton: string
    positionFretsTitle: (start: number, end: number) => string
  }

  /** "Аккорды" screen */
  chordsScreen: {
    tabSingle: string
    tabByKey: string
    rootLabel: string
    chordTypeLabel: string
    keyRootLabel: string
    keyQualityLabel: string
    keyChordsHint: string
    shapeLabel: string
    shapeOpen: string
    shapeBarre: (fret: number) => string
    shapeAtFret: (fret: number) => string
    shapeAllNotes: string
    shapeAllNotesStatus: string
    shapeHint: string
    shapeNoneForInstrument: string
  }

  /** "Гаммы" screen */
  scalesScreen: {
    rootLabel: string
    scaleTypeLabel: string
  }

  /** Settings popover (gear icon in the header) */
  settings: {
    title: string
    volumeLabel: string
    fretsLabel: string
    fretsPositionSuffix: string
  }

  fretboard: {
    nowPlayingPrefix: string
    nowPlayingSuffix: (fret: number, isOpen: boolean, stringNumber: number) => string
    hint: string
    /** Colour/symbol legend printed above the neck */
    legendRoot: string
    legendNote: string
    legendFinger: string
    legendMuted: string
    legendClick: string
  }

  languagePicker: {
    title: string
    subtitle: string
    confirm: string
  }

  help: {
    title: string
    closeAria: string
    sections: HelpSection[]
  }
}

const RU: UIStrings = {
  appTitle: 'Тренажёр грифа',
  helpButton: '❓ Как пользоваться',

  nav: {
    chords: '🎼 Аккорды',
    scales: '🎵 Гаммы',
  },

  controlPanel: {
    audioReady: 'Звук готов',
    audioLoading: 'Загрузка звука…',
    play: '▶ Играть',
    playing: '⏸ Играет…',
    selectionLabel: (modeLabel, root, typeLabel) => `${modeLabel}: ${root} ${typeLabel.toLowerCase()}`,
    selectionPositionSuffix: (index) => ` — позиция ${index}`,
    notesLabel: (notes) => `Ноты: ${notes.join(', ')}`,
    modeScale: 'Гамма',
    modeChord: 'Аккорд',
    positionLabel: 'Позиция',
    positionWholeNeckStatus: 'весь гриф',
    positionFretsStatus: (start, end) => `лады ${start}–${end}`,
    positionWholeNeckButton: 'Весь гриф',
    positionFretsTitle: (start, end) => `Лады ${start}–${end}`,
  },

  chordsScreen: {
    tabSingle: 'Один аккорд',
    tabByKey: 'Аккорды тональности',
    rootLabel: 'Нота',
    chordTypeLabel: 'Тип аккорда',
    keyRootLabel: 'Тональность',
    keyQualityLabel: 'Лад',
    keyChordsHint: 'Все 7 аккордов этой тональности — кликните любой, чтобы увидеть его на грифе',
    shapeLabel: 'Аппликатура',
    shapeOpen: 'Открытый',
    shapeBarre: (fret) => `Баррэ, ${fret} лад`,
    shapeAtFret: (fret) => `С ${fret} лада`,
    shapeAllNotes: 'Все ноты аккорда',
    shapeAllNotesStatus: 'все места на грифе, где есть ноты аккорда',
    shapeHint: '× — струну не играем, цифра — каким пальцем зажимать',
    shapeNoneForInstrument:
      'На бас-гитаре аккорды целиком обычно не зажимают — ниже показаны все ноты аккорда на грифе, по ним играют басовую партию.',
  },

  scalesScreen: {
    rootLabel: 'Тоника',
    scaleTypeLabel: 'Гамма',
  },

  settings: {
    title: 'Настройки',
    volumeLabel: 'Громкость',
    fretsLabel: 'Лады',
    fretsPositionSuffix: ' (задаёт выбранная позиция / аппликатура)',
  },

  fretboard: {
    nowPlayingPrefix: 'Сейчас звучит:',
    nowPlayingSuffix: (fret, isOpen, stringNumber) =>
      ` — лад ${fret}${isOpen ? ' (открытая струна)' : ''}, ${stringNumber}-я струна`,
    hint: 'Цифры слева от грифа — номера струн, цифры сверху — номера ладов.',
    legendRoot: 'тоника',
    legendNote: 'нота гаммы/аккорда',
    legendFinger: 'каким пальцем зажимать',
    legendMuted: 'струну не играем',
    legendClick: 'клик по ладу — звук',
  },

  languagePicker: {
    title: 'Выберите язык интерфейса',
    subtitle: 'Это можно изменить в любой момент кнопкой в шапке приложения.',
    confirm: 'Продолжить',
  },

  help: {
    title: '🎸 Как пользоваться тренажёром',
    closeAria: 'Закрыть',
    sections: [
      {
        heading: 'Что это за программа',
        body: 'Тренажёр показывает гаммы и аккорды прямо на грифе выбранного инструмента: какие ноты нажимать и где. Можно кликать по нотам мышкой, чтобы услышать их звук, и проигрывать гамму или аккорд целиком одной кнопкой.',
      },
      {
        heading: 'Два раздела: «Аккорды» и «Гаммы»',
        body: 'Крупные вкладки вверху страницы переключают, что вы разучиваете. Каждый раздел показывает только то, что относится к делу — не нужно продираться через лишние настройки, чтобы просто посмотреть один аккорд.',
      },
      {
        heading: 'Инструмент',
        body: 'Переключатель **Гитара / Бас-гитара / Укулеле** в шапке меняет, на каком грифе всё показывается. Строй и количество ладов подстраиваются автоматически, а вся остальная логика — гаммы, аккорды, позиции, проигрывание — работает одинаково для любого инструмента.',
      },
      {
        heading: 'Раздел «Аккорды» → «Один аккорд»',
        body: 'Выберите **ноту** и **тип аккорда** (мажор, минор, септаккорд…) крупными кнопками — на грифе появится настоящая аппликатура этого аккорда, та самая, что печатают в песенниках. Строка «Ноты: …» рядом с кнопкой «▶ Играть» называет, из каких нот аккорд состоит (например, C мажор — это C, E, G).\n\nЧитается аппликатура так: **цветная точка** — прижать струну на этом ладу, **маленькая цифра** на точке — каким пальцем (1 — указательный, 2 — средний, 3 — безымянный, 4 — мизинец), **×** слева от струны — эту струну не играем совсем, **цветная точка слева от порожка** — открытая струна, играем её не прижимая. Тусклые серые буквы у порожка — это просто названия открытых струн, они подписаны всегда и в аккорд не входят.',
      },
      {
        heading: 'Блок «Аппликатура»',
        body: 'У каждого аккорда есть несколько способов взять его на грифе, и они перечислены кнопками: **Открытый** — у порожка, с открытыми струнами (обычно самый простой), **Баррэ, N лад** — когда указательный палец прижимает сразу все струны на N-м ладу. Все варианты одного и того же аккорда звучат одинаково — начинайте с того, что стоит первым, он самый лёгкий.\n\nПоследняя кнопка, **«Все ноты аккорда»**, переключает в режим теории: она показывает не аппликатуру, а все места на грифе, где вообще встречаются ноты этого аккорда. Играть «всё сразу» так нельзя — это карта для тех, кто уже собирает свои варианты.',
      },
      {
        heading: 'Раздел «Аккорды» → «Аккорды тональности»',
        body: 'Выберите тональность (например «C» + Мажор) — и увидите все 7 аккордов, которые естественным образом встречаются в песнях этой тональности (I–VII). Кликните по любому — на грифе появится его готовая аппликатура, а строка «Ноты: …» назовёт состав. Удобно, если вы знаете тональность песни и хотите подобрать, какими аккордами её можно сыграть.',
      },
      {
        heading: 'Раздел «Гаммы»',
        body: 'Выберите **тонику** и **гамму** (мажор, минор, пентатоника, блюз и т.д.) — строка «Ноты: …» назовёт все ноты гаммы по порядку. По умолчанию гамма показана сразу по всему грифу — удобно для обзора. Блок «Позиция» сужает её до одной из канонических «коробок» (боксов) на 3-4 лада — так гамму разучивают на практике, не двигая руку: 5 позиций для пентатоники и блюза, 7 — для остальных гамм.',
      },
      {
        heading: 'Цвета на грифе',
        items: [
          '🟡 Жёлтый — тоника (главная нота, обычно с неё удобно начинать и заканчивать фразу).',
          '🔵 Синий — остальные ноты гаммы или аккорда.',
          'Слева от грифа подписан номер каждой струны (1 — самая тонкая, она наверху; самая толстая — внизу), а рядом — нота открытой струны. Они видны всегда, даже если не входят в текущую гамму, чтобы не потерять, где какая струна.',
          'Кликните по **любому** ладу на грифе — прозвучит именно эта нота (как на настоящем инструменте), даже если она серая и не входит в текущую гамму. Полифония: можно кликать быстро, звуки не обрываются.',
        ],
      },
      {
        heading: 'Кнопка «▶ Играть»',
        body: 'Проигрывает по очереди, от самой низкой ноты к самой высокой, всё, что сейчас подсвечено на грифе: ноты выбранной аппликатуры аккорда или выбранной позиции гаммы. Пока звучит нота — на грифе появляется белая подсветка вокруг именно того лада, который сейчас звучит, а над грифом крупно написано, какая это нота, лад и струна. Так сразу понятно, где на реальном инструменте нужно нажимать. Пока идёт воспроизведение, выбор временно заблокирован — дождитесь окончания или просто послушайте до конца.',
      },
      {
        heading: '🧭 С чего начать, если не знаете как заниматься',
        highlight: true,
        items: [
          'Выберите **инструмент** (Гитара / Бас-гитара / Укулеле) в шапке — по умолчанию открыта гитара.',
          'Определите тональность песни или упражнения, которое хотите разучить (если не знаете — начните с **E минор** или **A минор**, это самые «удобные» тональности).',
          'Откройте вкладку **Гаммы**, выберите тонику и, для начала, **минорную пентатонику** — самую простую гамму из 5 нот, с неё обычно начинают.',
          'В блоке **Позиция** нажмите **1** — гриф сузится до одной компактной аппликатуры на 3-4 лада вместо всего грифа целиком, её проще запомнить и играть.',
          'Нажмите **▶ Играть**, чтобы услышать гамму, затем попробуйте повторить её на реальном инструменте, глядя на подсвеченные лады.',
          'Откройте вкладку **Аккорды** → **Аккорды тональности** в той же тональности — это аккорды, которыми обычно играют песни в этом ключе. Кликайте по каждому по очереди, слушайте и подбирайте аппликатуру.',
          'Когда пентатоника станет привычной — попробуйте обычный **мажор**/**минор** (7 нот) или **блюз** для более «цветного» звучания.',
        ],
      },
      {
        heading: 'Настройки (⚙ в шапке)',
        body: 'Громкость воспроизведения и количество показанных ладов спрятаны за значком шестерёнки — их редко нужно менять, поэтому они не занимают места на основном экране. Больше ладов, чем есть у инструмента, ползунок не даст (у укулеле гриф короче гитарного).',
      },
    ],
  },
}

const EN: UIStrings = {
  appTitle: 'Fretboard Trainer',
  helpButton: '❓ How to use',

  nav: {
    chords: '🎼 Chords',
    scales: '🎵 Scales',
  },

  controlPanel: {
    audioReady: 'Sound ready',
    audioLoading: 'Loading sound…',
    play: '▶ Play',
    playing: '⏸ Playing…',
    selectionLabel: (modeLabel, root, typeLabel) => `${modeLabel}: ${root} ${typeLabel.toLowerCase()}`,
    selectionPositionSuffix: (index) => ` — position ${index}`,
    notesLabel: (notes) => `Notes: ${notes.join(', ')}`,
    modeScale: 'Scale',
    modeChord: 'Chord',
    positionLabel: 'Position',
    positionWholeNeckStatus: 'whole neck',
    positionFretsStatus: (start, end) => `frets ${start}–${end}`,
    positionWholeNeckButton: 'Whole neck',
    positionFretsTitle: (start, end) => `Frets ${start}–${end}`,
  },

  chordsScreen: {
    tabSingle: 'Single chord',
    tabByKey: 'Chords of a key',
    rootLabel: 'Note',
    chordTypeLabel: 'Chord type',
    keyRootLabel: 'Key',
    keyQualityLabel: 'Quality',
    keyChordsHint: 'All 7 chords of this key — click any one to see it on the neck',
    shapeLabel: 'Fingering',
    shapeOpen: 'Open',
    shapeBarre: (fret) => `Barre, fret ${fret}`,
    shapeAtFret: (fret) => `From fret ${fret}`,
    shapeAllNotes: 'All chord notes',
    shapeAllNotesStatus: 'every place on the neck these notes occur',
    shapeHint: '× — string not played, the digit is which finger frets it',
    shapeNoneForInstrument:
      "Bass players don't grip full chords — below are all the chord's notes on the neck, which is what a bass line is built from.",
  },

  scalesScreen: {
    rootLabel: 'Root',
    scaleTypeLabel: 'Scale',
  },

  settings: {
    title: 'Settings',
    volumeLabel: 'Volume',
    fretsLabel: 'Frets',
    fretsPositionSuffix: ' (set by the chosen position / fingering)',
  },

  fretboard: {
    nowPlayingPrefix: 'Now playing:',
    nowPlayingSuffix: (fret, isOpen, stringNumber) =>
      ` — fret ${fret}${isOpen ? ' (open string)' : ''}, string ${stringNumber}`,
    hint: 'Digits to the left of the neck are string numbers; digits on top are fret numbers.',
    legendRoot: 'root',
    legendNote: 'scale/chord note',
    legendFinger: 'which finger frets it',
    legendMuted: "string isn't played",
    legendClick: 'click a fret to hear it',
  },

  languagePicker: {
    title: 'Choose your language',
    subtitle: 'You can change this anytime with the button in the header.',
    confirm: 'Continue',
  },

  help: {
    title: '🎸 How to use the trainer',
    closeAria: 'Close',
    sections: [
      {
        heading: 'What this app does',
        body: 'The trainer shows scales and chords right on the fretboard of the selected instrument: which notes to press, and where. Click any note with the mouse to hear it, and play the whole scale or chord in order with one button.',
      },
      {
        heading: 'Two screens: "Chords" and "Scales"',
        body: 'The big tabs at the top of the page switch what you\'re practicing. Each screen shows only what\'s relevant to it — no need to wade through unrelated controls just to look at one chord.',
      },
      {
        heading: 'Instrument',
        body: 'The **Guitar / Bass Guitar / Ukulele** switch in the header changes which fretboard everything is shown on. The tuning and fret count adjust automatically, and everything else — scales, chords, positions, playback — works the same way for every instrument.',
      },
      {
        heading: '"Chords" → "Single chord"',
        body: 'Pick a **note** and a **chord type** (major, minor, seventh…) with big buttons — the neck shows a real fingering for that chord, the one a chord book prints. The "Notes: …" line next to "▶ Play" names what the chord is built from (C major is C, E, G).\n\nHow to read it: a **colored dot** means press that string at that fret, the **small digit** on the dot is which finger (1 index, 2 middle, 3 ring, 4 pinky), an **×** to the left of a string means don\'t play that string at all, and a **colored dot to the left of the nut** is an open string — played without pressing anything. The dim gray letters at the nut are just the open-string names; they are printed always and are not part of the chord.',
      },
      {
        heading: 'The "Fingering" block',
        body: 'Most chords can be held in several places on the neck, and each way gets its own button: **Open** — near the nut, using open strings (usually the easiest), **Barre, fret N** — the index finger presses every string at fret N. All of them sound like the same chord, so start with the first one, which is the easiest.\n\nThe last button, **"All chord notes"**, switches to a theory view: instead of a fingering it shows every place on the neck where the chord\'s notes occur. That isn\'t something to grab all at once — it\'s a map for working out your own voicings later.',
      },
      {
        heading: '"Chords" → "Chords of a key"',
        body: 'Pick a key (e.g. "C" + Major) and see all 7 chords that naturally occur in songs written in that key (I–VII). Click any one and the neck shows a ready fingering for it, with the "Notes: …" line naming what it\'s built from. Handy when you know a song\'s key and want to work out which chords fit it.',
      },
      {
        heading: '"Scales" screen',
        body: 'Pick a **root** and a **scale** (major, minor, pentatonic, blues, etc.) — the "Notes: …" line names every note of the scale in order. By default the scale is shown across the whole neck — good for an overview. The **Position** block narrows it to one of the canonical "boxes" spanning 3-4 frets — the way scales are actually practiced, without shifting the hand: 5 positions for pentatonic/blues, 7 for the rest.',
      },
      {
        heading: 'Colors on the fretboard',
        items: [
          '🟡 Yellow — the root (the main note; usually a good place to start and end a phrase).',
          '🔵 Blue — the rest of the scale or chord notes.',
          "To the left of the neck every string is labelled with its number (1 is the thinnest, at the top; the thickest is at the bottom) and with its open-string note. They stay visible even when not part of the current scale, so you never lose track of which string is which.",
          'Click **any** fret on the neck — it sounds exactly that note (just like on a real instrument), even if it\'s gray and not part of the current scale. Polyphonic: click quickly and notes won\'t cut each other off.',
        ],
      },
      {
        heading: 'The "▶ Play" button',
        body: 'Plays whatever is currently lit up on the neck — the notes of the selected chord fingering, or of the selected scale position — in order, lowest to highest. While a note sounds, a white glow appears around the exact fret making that sound, and a large caption above the neck shows the note, fret and string. That makes it immediately clear where to press on a real instrument. While playback runs, selection is temporarily locked — wait for it to finish, or just listen through.',
      },
      {
        heading: '🧭 Where to start if you have no idea',
        highlight: true,
        items: [
          'Pick an **instrument** (Guitar / Bass Guitar / Ukulele) in the header — guitar is open by default.',
          'Figure out the key of the song or exercise you want to learn (if you don\'t know it, start with **E minor** or **A minor** — the most "friendly" keys).',
          'Open the **Scales** tab, pick a root, and for a start, **minor pentatonic** — the simplest 5-note scale, usually the first one learned.',
          'In the **Position** block, click **1** — the neck narrows to one compact 3-4 fret fingering instead of the whole neck, much easier to memorize and play.',
          'Click **▶ Play** to hear the scale, then try to repeat it on a real instrument while watching the highlighted frets.',
          'Open **Chords** → **Chords of a key** in the same key — these are the chords songs in that key are usually played with. Click through each one, listen, and work out the fingering.',
          'Once the pentatonic feels natural, try the plain **major**/**minor** (7 notes) or **blues** for a more colorful sound.',
        ],
      },
      {
        heading: 'Settings (⚙ in the header)',
        body: 'Playback volume and the number of frets shown on the neck are tucked behind the gear icon — they\'re rarely changed, so they don\'t take up space on the main screen. The slider won\'t go past the number of frets the instrument actually has (a ukulele neck is shorter than a guitar\'s).',
      },
    ],
  },
}

export const TRANSLATIONS: Record<Language, UIStrings> = { ru: RU, en: EN }
