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
