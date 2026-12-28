window.VAKA = {
  ev: {
    foto: 'Deniz’in fotoğrafı (arkasında: 2004)',
    defter: 'Ajanda: “Cuma, R. abi. Anneme sonra”',
    fis: 'Kafe fişi: 21:40, iki çay',
    kamera: 'Bakkal: elinde sırt çantasıyla iskeleye indi',
    sayfa: 'Yırtık sayfa: “Rıza abi kayığı hazır tutacak”',
    mektup: 'Mektup: “Kazandım ama söyleyemedim”',
    telefon: 'Telefon: “Yurt kaydı pazartesi 09:00”',
    bilet: 'Vapur bileti: Kadıköy–Karaköy, 07:15',
    plan: 'Çıkarım: ayrılışı önceden planladı',
    hedef: 'Çıkarım: karşıda bir okula kaydoluyor'
  },
  spots: [
    {
      id: 'buro',
      kind: 'npc',
      ad: 'Büro: Aysel Hanım',
      at: [40.9850, 29.0263],
      give: 'foto',
      talk: 'Kızım Deniz dün akşamdan beri yok. Çantası da gitmiş. Polise haber verdim ama siz de bakın. Fotoğrafı alın; önce odasına bakın.'
    },
    {
      id: 'ev',
      kind: 'prop',
      ad: 'Deniz’in odası',
      at: [40.9838, 29.0282],
      give: 'defter',
      talk: 'Dolap yarı boş: acele değil, seçerek toplanmış. Masada bir ajanda. Kaçırılan biri kışlık kazak katlamaz.'
    },
    {
      id: 'ece',
      kind: 'npc',
      ad: 'Kafe: Ece',
      at: [40.9828, 29.0252],
      give: 'fis',
      talk: 'Deniz mi? Dün buradaydı, yaşlıca bir adamla çay içti. 21:40’ta kalktılar. Fiş duruyor, alın.'
    },
    {
      id: 'hasan',
      kind: 'npc',
      ad: 'Bakkal: Hasan',
      at: [40.9817, 29.0267],
      lie: 'Kimseyi görmedim, işim gücüm var.',
      want: 'fis',
      give: 'kamera',
      talk: '21:40 ha... Peki. Sırt çantasıyla iskeleye indi. Yanında balıkçı Rıza vardı.'
    },
    {
      id: 'bank',
      kind: 'prop',
      ad: 'Sahil bankı',
      at: [40.9806, 29.0250],
      give: 'sayfa',
      talk: 'Bankın altında ajandadan kopmuş bir sayfa.'
    },
    {
      id: 'riza',
      kind: 'npc',
      ad: 'Balıkçı Rıza',
      at: [40.9798, 29.0243],
      lie: 'O kızı tanımam.',
      want: 'sayfa',
      give: null,
      talk: 'Söz vermiştim... Kayıkhanedeki dolaba bir şeyler bıraktı. Şifre, kafeden kalktığımız saat.'
    },
    {
      id: 'kayik',
      kind: 'prop',
      ad: 'Kayıkhane dolabı',
      at: [40.9797, 29.0233],
      lock: '2140',
      give: 'mektup',
      talk: 'Dolapta annesine yazılmış, gönderilmemiş bir mektup ve kapalı bir telefon var.'
    },
    {
      id: 'tel',
      kind: 'prop',
      ad: 'Telefonu aç (kayıkhane)',
      at: [40.9797, 29.0233],
      lock: '2004',
      give: 'telefon',
      talk: 'Açıldı. Son mesaj: “Yurt kaydı pazartesi 09:00, geç kalma.”'
    },
    {
      id: 'gise',
      kind: 'npc',
      ad: 'İskele görevlisi: Selin',
      at: [40.9793, 29.0252],
      lie: 'Günde yüzlerce yolcu geçiyor.',
      want: 'foto',
      give: 'bilet',
      talk: 'Bu kız! Bu sabah 07:15 için bilet aldı, koçanı burada.'
    }
  ],
  birlestir: [
    ['defter', 'sayfa', 'plan'],
    ['telefon', 'bilet', 'hedef']
  ],
  son: [
    ['Deniz’e ne oldu?', ['Kaçırıldı', 'Kendi isteğiyle gitti', 'Kaza geçirdi'], 1],
    ['Ona kim yardım etti?', ['Hasan', 'Ece', 'Rıza'], 2],
    ['Neden sakladı?', ['Üniversiteyi kazandı, söylemeye çekindi', 'Borcu vardı', 'Biri tehdit ediyordu'], 0]
  ],
  bitis: 'Deniz annesini aradı. Karşıda, yurt kuyruğundaymış. Aysel Hanım önce ağladı, sonra hangi bölüm olduğunu sordu. Vaka kapandı.'
};
