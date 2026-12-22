"use strict";
// Veřejné prameny pro web. Původní čísla fotek a map v odkazech zůstávají beze změny.
const PRAMENY = {
  "lisice": "https://eldok.svkhk.cz/out/Chlumecke_listy/Chlumecke_listy_2006/Chlumecke_listy_2006_07.pdf#page=4",
  "lovcice": "https://eldok.svkhk.cz/out/Chlumecke_listy/Chlumecke_listy_2006/Chlumecke_listy_2006_04.pdf#page=7",
  "obce": "https://eldok.svkhk.cz/out/Chlumecke_listy/Chlumecke_listy_2012/Chlumecke_listy_2012_05.pdf#page=6",
  "les": "https://www.krasny-les.cz/e_download.php?file=data%2Feditor%2F3cs_5.pdf&original=H.posledn%C3%AD+2.pdf#page=4",
  "pohlednice": "https://www.frydlantsko.com/data_Frydlantsko/Krasny%20Les/Krasny%20Les.html",
  "posta": "https://www.dopravniwebovka.cz/kosmonosy/",
  "namesti": "https://nasekosmonosy.cz/tenkrat/250-kosmonoske-namesti-nebo-naves-dil-druhy",
  "cenia": "https://geoportal.gov.cz/web/guest/news?id=143573",
  "roky": "https://micka.cenia.cz/en/record/basic/62208754-7a50-452b-8f4b-729ac0a80164",
  "cuzk": "https://geoportal.cuzk.gov.cz/Default.aspx?metadataID=CZ-CUZK-ORTOFOTO-R&mode=TextMeta&side=ortofoto",
  "cc": "https://creativecommons.org/licenses/by/4.0/",
  "sa": "https://creativecommons.org/licenses/by-sa/4.0/"
};

const ALBUM = [
  {
    id: "posta", w: 1554, h: 966, nazev: "Poštovní kočí se svým vozem · 1905",
    popis: "Takový vůz řídil poštovní kočí. Na fotce z německého Hohenlimburgu je kočí Beckmann u posledního koňského poštovního vozu v srpnu 1905. Fotka přibližuje povolání dědečka Josefa Kaňky.",
    kredit: "Archiv Bärwinkel, fotograf neuveden · volné dílo", odkaz: "https://commons.wikimedia.org/wiki/File:Letzter_Pferde-Postwagen_1905.jpg",
    pribeh: "dostavnik"
  },
  {
    id: "zamek", w: 2100, h: 1380, nazev: "Frýdlantský zámek · 1903",
    popis: "Nad městem se tyčí zámek. Pod obrázkem na pohlednici z roku 1903 je ještě místo na pár ručně psaných slov. Tehdy se na pohledy z Frýdlantu tisklo německé jméno Friedland.",
    kredit: "Robert J. Weber, Zeno.org · volné dílo", odkaz: "https://commons.wikimedia.org/wiki/File:Friedland_i._B%C3%B6hmen_(CZ),_Tschechien_-_Schloss_(Zeno_Ansichtskarten).jpg", obec: "frydlant"
  },
  {
    id: "smedava", w: 2100, h: 1338, nazev: "Smědava a hájovna · kolem roku 1900",
    popis: "Na kraji lesa nad Bílým Potokem v Jizerských horách stála horská chata a vedle ní hájovna. Na staré pohlednici najdeš pro Smědavu německý název Wittighaus.",
    kredit: "Ferd. Stracke, Reichenberg, Zeno.org · volné dílo", odkaz: "https://commons.wikimedia.org/wiki/File:Friedland_i._B%C3%B6hmen_(CZ),_Tschechien_-_Wittighaus_und_Forsthaus_(Zeno_Ansichtskarten).jpg"
  },
  {
    id: "radnice", w: 612, h: 512, nazev: "Mladá Boleslav, stará radnice · 1905",
    popis: "Pohled ze Staroměstského náměstí na věž s hodinami pochází z boleslavského alba z roku 1905. V nedalekých Kosmonosích se o tři roky později narodil tvůj tatínek Josef.",
    kredit: "Ferdinand Krompe · volné dílo", odkaz: "https://commons.wikimedia.org/wiki/File:Mlad%C3%A1_Boleslav,_Star%C3%A1_radnice_1905_a_01.png", pribeh: "postak"
  },
  {
    id: "divadlo", w: 1122, h: 882, nazev: "Nové divadlo v Mladé Boleslavi · 1909",
    popis: "Takhle vypadalo tehdy nové městské divadlo v Mladé Boleslavi. Jeho německý popisek prozrazuje staré jméno města, Jungbunzlau.",
    kredit: "Fotograf neuveden · volné dílo", odkaz: "https://commons.wikimedia.org/wiki/File:Das_neue_Stadttheater_in_Jungbunzlau,_1909.jpg"
  },
  {
    id: "sevcuv-stul", w: 2100, h: 1575, nazev: "U ševcovského stolu · kolem roku 1930",
    popis: "Ševci byli v obou větvích rodiny. V Kosmonosích byl obuvníkem Josef Křelina, při svatbě v Lovčicích zapsali jako ševce Václava Kolbabu. Podívej se na nástroje jiného ševce, Xavera Bluma ze Švýcarska.",
    kredit: "Foto © Roy Egloff, 2021 · Museum Burg Zug · zmenšeno pro web", licence: "CC BY-SA 4.0", odkaz: "https://commons.wikimedia.org/wiki/File:CH.ZG.Zug_Museum-Burg-Zug_shoemaker%27s-workbench-around-1930.jpg",
    pribeh: "vandrovni-knizka"
  }
].map(f => ({ ...f, src: "album/" + f.id + ".webp", n: "album/" + f.id + "-n.webp" }));

// Obě vrstvy mají vždy stejný výřez v S-JTSK. Rok odpovídá středu výřezu podle CENIA.
const PROMENY = [
  ["lisice", "Lišice", 1954, 3, "Tady se narodila tvoje maminka Emilie. Podívej se na zatáčku u lesa vpravo. Na novém snímku vedle ní uvidíš rybník.", "lisice"],
  ["krasny-les", "Krásný Les", 1953, 2, "Tvůj tatínek Josef tu v roce 1953 bydlel. Vpravo nahoře se podívej, jak se za tu dobu rozrostl kamenolom.", "krasny-les"],
  ["kosmonosy", "Kosmonosy", 1954, 4, "Tady se v roce 1908 narodil tvůj tatínek. Jeho táta Josef tu pracoval jako poštovní kočí a později jako listonoš.", "dostavnik"],
  ["lovcice", "Lovčice", 1954, 24, "V Lovčicích se narodil švec Václav Kolbaba. V roce 1864 si tu vzal Annu Hladíkovou z Nepolis.", "vandrovni-knizka"],
  ["novy-bydzov", "Nový Bydžov", 1954, 7, "Anna Janatová a Václav Kolbaba se tady v roce 1922 vzali. Najdeš na obou snímcích čtvercové náměstí?", "svatba"],
  ["chlumec-nad-cidlinou", "Chlumec nad Cidlinou", 1954, 2, "V Chlumci měli 16. května 1943 svatbu tvoji rodiče Josef Kaňka a Emilie Kolbabová.", "postak"],
  ["frydlant", "Frýdlant", 1953, 3, "Frýdlant leží nedaleko Krásného Lesa. V rodinných dokladech je u jména tvé maminky Emilie uvedený jako místo jejího úmrtí.", "krasny-les"],
  ["katusice", "Katusice", 1954, 4, "Tady se na panském dvoře roku 1869 narodil tvůj dědeček Josef Kaňka.", "ovcak"],
  ["sukorady", "Sukorady", 1954, 8, "V Sukoradech se roku 1846 narodil Pavel Kaňka. Později odešel do služby na dvůr v Katusicích.", "ovcak"],
  ["husi-lhota", "Husí Lhota", 1954, 8, "Když se v roce 1900 ženil dědeček Josef, byl jeho tatínek Pavel Kaňka rolníkem v Husí Lhotě.", "ovcak"],
  ["roven", "Roveň u Sobotky", 1954, 5, "Tady se v roce 1874 narodila tvoje babička Žofie Křelinová, maminka tvého tatínka.", "postak"],
  ["nepolisy", "Nepolisy", 1954, 25, "Z Nepolis pocházela Anna Hladíková. Za ševce Václava Kolbabu se provdala v sousedních Lovčicích.", "vandrovni-knizka"],
  ["zbran", "Zbraň", 1954, 13, "Ve Zbrani u Žiželic se roku 1872 narodila Anna Štěrbová, maminka tvého dědečka Václava Kolbaby."],
  ["zizelice", "Žiželice", 1954, 12, "V lednu 1894 se tu brali rodiče tvého dědečka Václava, Václav Kolbaba z Lišic a Anna Štěrbová ze Zbraně."]
].map(([id, nazev, rok, osoba, popis, pribeh]) => ({
  id, nazev, rok, osoba, popis, pribeh, w: 1920, h: 1440,
  src: "album/" + id + "-drive.webp", dnes: "album/" + id + "-dnes.webp"
}));

// Originály zobrazuje přímo web sbírky. Rok odeslání není datem pořízení záběru.
const POHLEDNICE = [
  ["002", "hostinec", 575, 360, "Thautův hostinec a Bažantnice", "Odesláno 1899",
    "Nahoře se táhne celá vesnice pod kopci. V levém oválu je Thautův hostinec, v pravém Bažantnice. Mezi obrázky zbylo místo na pár řádků psaných rukou."],
  ["050a", "bazantnice", 575, 362, "Alej k Bažantnici", "Odesláno 1900",
    "Vlevo se cesta ztrácí pod korunami stromů. Vedle ní je mezi růžovými květy pohled na dům. Německé slovo Fasangarten znamená Bažantnice."],
  ["047a", "nadrazi", 575, 370, "První roky železnice", "Odesláno 1904",
    "Mezi obrázky hostince a Bažantnice najdeš i malou červenou budovu u kolejí. Když pohlednice putovala poštou, byla zdejší trať v provozu teprve asi dva roky."],
  ["038", "zahradnictvi", 575, 359, "Zahradnictví Karla Maie", "Vydáno kolem roku 1910",
    "Mezi domy leží jedna řada pařenišť za druhou. Všimni si skleněných oken a lidí, kteří se mezi nimi zastavili kvůli fotografovi."],
  ["037", "fara", 575, 370, "Kostel, fara a škola", "Odesláno 1912",
    "Vlevo poznáš kostel podle vysoké věže. Nad dalšími dvěma domy je drobným písmem napsáno Pfarrei a Schule, tedy fara a škola."],
  ["023", "skola", 575, 360, "Nová škola", "Odesláno 1915",
    "Na průčelí nad vchodem stojí Volksschule, česky obecná škola. Novou školu otevřeli v roce 1912. Na pohlednici je před ní ještě volné prostranství."],
  ["007", "pozdrav", 575, 365, "Čtyři pohledy na Krásný Les", "Odesláno 1917",
    "Uprostřed je vlaková zastávka. Kolem ní se na jeden lístek vešel mlýn, kousek vsi i kostel se školou. Na dalších čtyřech obrázcích si je můžeš prohlédnout zblízka."],
  ["007V1", "zastavka", 531, 400, "Železniční zastávka", "Detail pohlednice odeslané 1917",
    "Za kolejemi stojí nízká budova zastávky. Nahoře je německý nápis Haltestelle. Trať z Frýdlantu do Jindřichovic otevřeli v srpnu 1902."],
  ["007V2", "mlyn", 575, 343, "Neumannův mlýn", "Detail pohlednice odeslané 1917",
    "Dlouhá budova mlýna se zrcadlí ve vodě. Na bližším břehu leží pokácené kmeny. Nápis Neumann Mühle prozrazuje jméno mlýna."],
  ["007V3", "rozcesti", 575, 373, "Mezi chalupami", "Detail pohlednice odeslané 1917",
    "U rozcestí stojí dva vysoké stromy a za nimi tmavá chalupa obrácená štítem do cesty. Na obzoru je vidět táhlý hřeben kopců."],
  ["007V4", "kostel", 575, 356, "Kostel se školou", "Detail pohlednice odeslané 1917",
    "Přes pole vidíš věž kostela uprostřed mezi dvěma světlými budovami. Z takové dálky je pěkně vidět, jak blízko u sebe stály."],
  ["049a", "statek", 575, 358, "Na dvoře statku číslo 71", "Odesláno 1919",
    "Pod mohutným stromem se před fotografem sešlo několik lidí. V patře statku dobře uvidíš tmavé trámy a světlá pole mezi nimi. Takové stavbě se říká hrázděná."],
  ["011", "pomnik", 575, 354, "Odhalení pomníku", "2. listopadu 1924",
    "Před pomníkem jsou položené věnce. Na snímku je rukou připsané datum slavnosti i německá jména dvou obcí, Schönwald a Rückersdorf. Dnes je známe jako Krásný Les a Dolní Řasnici."],
  ["039a", "ulice", 575, 372, "Cesta vesnicí", "Odesláno 1928",
    "Po levé straně cesty stojí nízké domky za dřevěnými ploty. Vpravo se podél silnice táhne řada světlých sloupků. Zkus tenhle pohled porovnat s cestou na pohlednici odeslané roku 1942."],
  ["029a", "pozar", 575, 361, "Kouř nad střechami", "Odesláno 1929",
    "Z protějšího svahu je vidět, jak se nad domy vznáší hustý kouř. Další snímek zachycuje hašení zblízka."],
  ["031a", "haseni", 575, 363, "Při hašení požáru", "Odesláno 1929",
    "V trávě mezi stromy se táhnou hadice. Když si snímek přiblížíš, uvidíš i postavy nahoře v kouři."],
  ["033", "udoli", 575, 362, "Krásný Les mezi poli", "Vydáno 1929",
    "Z výšky je vidět, jak se vesnice táhla údolím. Nad střechy a koruny stromů vyčnívá vlevo od středu vysoký komín."],
  ["051a", "zatacka", 575, 362, "Za zatáčkou kostel", "Odesláno 1942",
    "Za domky už vykukuje kostelní věž. Podél silnice se střídají dřevěné ploty a bílé sloupky. Podobný pohled najdeš na snímku odeslaném v roce 1928."],
  ["014", "louka", 575, 361, "Přes louku k domům", "Asi 1955 až 1960",
    "Z louky je vidět několik stavení a rovná cesta, která stoupá mezi poli k obzoru. Přibližně v téhle době žil v Krásném Lese i tvůj tatínek Josef."],
  ["018", "rasnice", 575, 364, "Krásný Les a Dolní Řasnice", "Asi 1955 až 1960",
    "Za rozkvetlou loukou se mezi stromy objevují střechy domů. Uprostřed se zvedá kostelní věž. Pohlednice nese jména obou sousedních obcí."],
  ["020", "pole", 575, 359, "Domky za rozkvetlým polem", "Asi 1955 až 1960",
    "Mezi rozkvetlým polem a holými větvemi stromů stojí řada světlých domků. Všimni si, jak má každý trochu jiný štít."],
  ["024", "skola-orbis", 575, 363, "Škola za vzrostlými stromy", "Asi 1955 až 1960",
    "Před školou už rostou vysoké stromy a stojí sloup s dráty. Na pohlednici odeslané roku 1915 je naopak vidět skoro do každého okna."],
  ["025", "skola-kola", 575, 392, "Před školou", "Rok neznáme",
    "Tentokrát fotograf zachytil i celou cestu podél školy. Přibliž si pravý dolní roh. Před budovou se právě sešlo několik lidí s koly."],
  ["026", "pod-kostelem", 575, 394, "Pod kostelní věží", "Rok neznáme",
    "Na svahu pod kostelem se mezi stromy schovávají střechy domů. Světlé štíty v popředí vynikají proti tmavým korunám stromů."]
].map(([cislo, id, w, h, nazev, kdy, popis]) => ({
  id, w, h, nazev, kdy, popis,
  src: "https://www.frydlantsko.com/Fotoalbum_Frydlantsko/Krasny%20Les/Krasny%20Les%20" + cislo + ".jpg",
  kredit: ["025", "026"].includes(cislo) ? "Foto J. Nechanský · Orbis Praha" :
    ["014", "018", "020", "024"].includes(cislo) ? "Vydal Orbis" : ""
}));
