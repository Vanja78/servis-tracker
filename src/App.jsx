import { useState } from 'react'
import { supabase } from './lib/supabase'
import imageCompression from 'browser-image-compression'
import {
  Wrench,
  Paintbrush,
  Car,
  Plus,
  Camera,
  Trash2,
  CheckCircle2,
  Lock,
  LogOut,
  Search,
  Image as ImageIcon,
  FileText,
  Sliders,
  Printer,
  Copy,
  Check,
  ClipboardList,
  AlertCircle,
  Gauge
} from 'lucide-react'

const MAJSTOR_PIN = '1978'
const STORAGE_BUCKET = 'slike-radova'

const FAZE_MEHANIKA = [
  { procenat: 0, naziv: 'Zakazano / Čeka prijem' },
  { procenat: 10, naziv: 'Vozilo primljeno u servis' },
  { procenat: 20, naziv: 'Dijagnostika i defektaža u toku' },
  { procenat: 30, naziv: 'Utvrđen kvar — čeka se odobrenje' },
  { procenat: 40, naziv: 'Poručeni i čekaju se delovi' },
  { procenat: 50, naziv: 'Rasklapanje i priprema' },
  { procenat: 60, naziv: 'Delovi stigli — ugradnja u toku' },
  { procenat: 70, naziv: 'Završna montaža i podešavanje' },
  { procenat: 80, naziv: 'Testiranje i kontrola kvaliteta' },
  { procenat: 90, naziv: 'Završeno — pranje i priprema' },
  { procenat: 100, naziv: 'Spremno za preuzimanje' }
]

const FAZE_LIMARIJA = [
  { procenat: 0, naziv: 'Zakazano / Čeka prijem' },
  { procenat: 10, naziv: 'Vozilo primljeno na limariju' },
  { procenat: 20, naziv: 'Procena štete i rasklapanje delova' },
  { procenat: 30, naziv: 'Čeka se odobrenje / nabavka delova' },
  { procenat: 40, naziv: 'Limarski radovi / izvlačenje i pasovanje' },
  { procenat: 50, naziv: 'Gitovanje i grubo brušenje' },
  { procenat: 60, naziv: 'Nanošenje špric-gita (prajmera)' },
  { procenat: 70, naziv: 'Fino vodeno brušenje i maskiranje' },
  { procenat: 80, naziv: 'Farbanje i lakiranje u komori' },
  { procenat: 90, naziv: 'Poliranje i sklapanje delova' },
  { procenat: 100, naziv: 'Završna kontrola — spremno za preuzimanje' }
]

function dohvatiFaze(tipRadova) {
  return tipRadova === 'limarija' ? FAZE_LIMARIJA : FAZE_MEHANIKA
}

function nadjiNajbliziOpisFaze(tipRadova, procenat) {
  const faze = dohvatiFaze(tipRadova)
  const tacna = faze.find((f) => f.procenat === Number(procenat))
  if (tacna) return tacna.naziv
  const manja = [...faze].reverse().find((f) => f.procenat <= Number(procenat))
  return manja ? manja.naziv : faze[0].naziv
}

function getNazivVozila(v) {
  return v?.['marka model'] || v?.marka_model || v?.vozilo || 'Nepoznato vozilo'
}

function formatDatum(isoString) {
  if (!isoString) return ''
  try {
    return new Date(isoString).toLocaleDateString('sr-RS', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    })
  } catch {
    return ''
  }
}

export default function App() {
  const [rezim, setRezim] = useState('login')
  const [tabPrijava, setTabPrijava] = useState('klijent')

  // Prijava
  const [tabliceInput, setTabliceInput] = useState('')
  const [pinInput, setPinInput] = useState('')
  const [majstorPinInput, setMajstorPinInput] = useState('')
  const [porukaGreske, setPorukaGreske] = useState('')
  const [ucitavanje, setUcitavanje] = useState(false)

  // Klijentski prikaz
  const [aktivnoVoziloKlijent, setAktivnoVoziloKlijent] = useState(null)
  const [naloziKlijent, setNaloziKlijent] = useState([])
  const [uvecanaSlika, setUvecanaSlika] = useState(null)

  // Radionički prikaz
  const [svaVozila, setSvaVozila] = useState([])
  const [pretragaVozila, setPretragaVozila] = useState('')
  const [izabranoVozilo, setIzabranoVozilo] = useState(null)
  const [naloziVozila, setNaloziVozila] = useState([])
  const [filterNaloga, setFilterNaloga] = useState('svi')
  const [aktivanNalog, setAktivanNalog] = useState(null)

  // Novo vozilo
  const [prikaziNovoVozilo, setPrikaziNovoVozilo] = useState(false)
  const [novoVozilo, setNovoVozilo] = useState({
    'marka model': '',
    win: '',
    godiste: new Date().getFullYear(),
    tablice: '',
    vlasnik_ime: '',
    vlasnik_telefon: '',
    pin_kod: Math.floor(1000 + Math.random() * 9000).toString()
  })

  // Novi radni nalog
  const [prikaziNoviNalog, setPrikaziNoviNalog] = useState(false)
  const [noviNalog, setNoviNalog] = useState({
    tip_radova: 'mehanika',
    opis_kvara: '',
    kilometraza: '',
    sledeci_servis_km: ''
  })

  // Stavke naloga
  const [novaStavka, setNovaStavka] = useState({
    naziv: '',
    tip: 'deo',
    cena: ''
  })

  // Upload slika & servisni listić
  const [uploadUspesan, setUploadUspesan] = useState(false)
  const [slanjeSlike, setSlanjeSlike] = useState(false)
  const [prikaziListic, setPrikaziListic] = useState(false)
  const [kopirano, setKopirano] = useState(false)

  // --- PRIJAVA KLIJENTA (preko sigurne RPC funkcije ili direktnog upita) ---
  async function handleKlijentLogin(e) {
    e.preventDefault()
    setPorukaGreske('')
    setUcitavanje(true)

    const ocisceneTablice = tabliceInput.trim().toUpperCase()
    const ociscenPin = pinInput.trim()

    let vozilo = null

    const { data: rpcData, error: rpcError } = await supabase.rpc('prijava_klijenta', {
      p_tablice: ocisceneTablice,
      p_pin: ociscenPin
    })

    if (!rpcError && rpcData && rpcData.length > 0) {
      vozilo = rpcData[0]
    } else {
      const { data: fallbackData } = await supabase
        .from('vozila')
        .select('*')
        .ilike('tablice', ocisceneTablice)
        .eq('pin_kod', ociscenPin)

      if (fallbackData && fallbackData.length > 0) {
        vozilo = fallbackData[0]
      }
    }

    if (!vozilo) {
      setPorukaGreske('Pogrešne registarske tablice ili PIN kod. Proverite podatke sa servisnog listića.')
      setUcitavanje(false)
      return
    }

    setAktivnoVoziloKlijent(vozilo)
    await ucitajDetaljneNalogeVozila(vozilo.id, setNaloziKlijent)
    setUcitavanje(false)
    setRezim('klijent')
  }

  // --- PRIJAVA MAJSTORA ---
  async function handleMajstorLogin(e) {
    e.preventDefault()
    setPorukaGreske('')
    if (majstorPinInput !== MAJSTOR_PIN) {
      setPorukaGreske('Neispravan radionički PIN kod.')
      return
    }
    setMajstorPinInput('')
    setRezim('majstor')
    await ucitajSvaVozila()
  }

  async function ucitajSvaVozila() {
    setUcitavanje(true)
    const { data, error } = await supabase
      .from('vozila')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      const { data: fallbackData } = await supabase.from('vozila').select('*')
      setSvaVozila(fallbackData || [])
    } else {
      setSvaVozila(data || [])
    }
    setUcitavanje(false)
  }

  async function ucitajDetaljneNalogeVozila(voziloId, setter) {
    const { data: nalozi } = await supabase
      .from('radni_nalozi')
      .select('*')
      .eq('vozilo_id', voziloId)
      .order('created_at', { ascending: false })

    if (!nalozi) {
      setter([])
      return []
    }

    const obogaceniNalozi = await Promise.all(
      nalozi.map(async (nalog) => {
        const { data: stavke } = await supabase
          .from('stavke_naloga')
          .select('*')
          .eq('nalog_id', nalog.id)

        const { data: slike } = await supabase
          .from('slike_radova')
          .select('*')
          .eq('nalog_id', nalog.id)

        return {
          ...nalog,
          stavke: stavke || [],
          slike: slike || []
        }
      })
    )

    setter(obogaceniNalozi)
    return obogaceniNalozi
  }

  async function izaberiVoziloURadionici(vozilo) {
    setIzabranoVozilo(vozilo)
    setAktivanNalog(null)
    setPrikaziListic(false)
    const lista = await ucitajDetaljneNalogeVozila(vozilo.id, setNaloziVozila)
    if (lista && lista.length > 0) {
      setAktivanNalog(lista[0])
    }
  }

  async function sacuvajNovoVozilo(e) {
    e.preventDefault()
    if (!novoVozilo['marka model'] || !novoVozilo.tablice) return

    const nazivVozila = novoVozilo['marka model'].trim()

const payload = {
  'marka model': nazivVozila,
  marka_model: nazivVozila,
  win: novoVozilo.win.trim().toUpperCase() || null,
  tablice: novoVozilo.tablice.trim().toUpperCase(),
  godiste: Number(novoVozilo.godiste) || null,
  vlasnik_ime: novoVozilo.vlasnik_ime.trim(),
  vlasnik_telefon: novoVozilo.vlasnik_telefon.trim(),
  pin_kod: novoVozilo.pin_kod.trim()
}

    const { data, error } = await supabase.from('vozila').insert([payload]).select()

    if (!error && data && data.length > 0) {
      setPrikaziNovoVozilo(false)
      setNovoVozilo({
        'marka model': '',
        win: '',
        godiste: new Date().getFullYear(),
        tablice: '',
        vlasnik_ime: '',
        vlasnik_telefon: '',
        pin_kod: Math.floor(1000 + Math.random() * 9000).toString()
      })
      await ucitajSvaVozila()
      izaberiVoziloURadionici(data[0])
    } else {
      alert('Greška pri čuvanju vozila: ' + (error?.message || ''))
    }
  }

  async function obrisiVozilo(vozilo) {
    if (!window.confirm(`Obrisati vozilo ${getNazivVozila(vozilo)} (${vozilo.tablice}) i sve njegove naloge?`)) {
      return
    }
    const { error } = await supabase.from('vozila').delete().eq('id', vozilo.id)
    if (!error) {
      if (izabranoVozilo?.id === vozilo.id) {
        setIzabranoVozilo(null)
        setAktivanNalog(null)
        setNaloziVozila([])
      }
      await ucitajSvaVozila()
    } else {
      alert('Greška pri brisanju vozila: ' + error.message)
    }
  }

  async function kreirajRadniNalog(e) {
    e.preventDefault()
    if (!izabranoVozilo || !noviNalog.opis_kvara) return

    const pocetnaFaza = nadjiNajbliziOpisFaze(noviNalog.tip_radova, 10)
    const km = Number(noviNalog.kilometraza) || null
    const sledeciKm = Number(noviNalog.sledeci_servis_km) || (km ? km + 10000 : null)

    const { data, error } = await supabase
      .from('radni_nalozi')
      .insert([
        {
          vozilo_id: izabranoVozilo.id,
          tip_radova: noviNalog.tip_radova,
          opis_kvara: noviNalog.opis_kvara,
          kilometraza: km,
          sledeci_servis_km: sledeciKm,
          status: 'u_toku',
          napredak_procenat: 10,
          opis_trenutne_faze: pocetnaFaza,
          napomena_majstora: ''
        }
      ])
      .select()

    if (!error && data) {
      setPrikaziNoviNalog(false)
      setNoviNalog({ tip_radova: 'mehanika', opis_kvara: '', kilometraza: '', sledeci_servis_km: '' })
      const osvezeni = await ucitajDetaljneNalogeVozila(izabranoVozilo.id, setNaloziVozila)
      const kreirani = osvezeni.find((n) => n.id === data[0].id)
      if (kreirani) setAktivanNalog(kreirani)
    } else {
      alert('Greška pri otvaranju naloga: ' + (error?.message || ''))
    }
  }

  async function obrisiNalog(nalog) {
    if (!window.confirm(`Obrisati radni nalog "${nalog.opis_kvara}"?`)) return
    const { error } = await supabase.from('radni_nalozi').delete().eq('id', nalog.id)
    if (!error && izabranoVozilo) {
      const osvezeni = await ucitajDetaljneNalogeVozila(izabranoVozilo.id, setNaloziVozila)
      setAktivanNalog(osvezeni[0] || null)
    }
  }

  async function azurirajNapredak(nalogId, noviProcenat, noviOpisFaze = null) {
    const procenatNum = Math.min(100, Math.max(0, Number(noviProcenat)))
    const tip = aktivanNalog?.tip_radova || 'mehanika'
    const opis = noviOpisFaze !== null ? noviOpisFaze : nadjiNajbliziOpisFaze(tip, procenatNum)
    const status = procenatNum === 100 ? 'zavrseno' : 'u_toku'
    const zavrsenoAt = procenatNum === 100 ? new Date().toISOString() : null

    setAktivanNalog((prev) =>
      prev
        ? {
            ...prev,
            napredak_procenat: procenatNum,
            opis_trenutne_faze: opis,
            status,
            zavrseno_at: zavrsenoAt
          }
        : null
    )

    const { error } = await supabase
      .from('radni_nalozi')
      .update({
        napredak_procenat: procenatNum,
        opis_trenutne_faze: opis,
        status,
        zavrseno_at: zavrsenoAt
      })
      .eq('id', nalogId)

    if (!error && izabranoVozilo) {
      await ucitajDetaljneNalogeVozila(izabranoVozilo.id, setNaloziVozila)
    }
  }

  async function sacuvajDodatnaPoljaNaloga(nalogId, polja) {
    setAktivanNalog((prev) => (prev ? { ...prev, ...polja } : null))
    await supabase.from('radni_nalozi').update(polja).eq('id', nalogId)
    if (izabranoVozilo) {
      await ucitajDetaljneNalogeVozila(izabranoVozilo.id, setNaloziVozila)
    }
  }

  async function dodajStavkuNaloga(e) {
    e.preventDefault()
    if (!aktivanNalog || !novaStavka.naziv) return

    const { error } = await supabase.from('stavke_naloga').insert([
      {
        nalog_id: aktivanNalog.id,
        naziv: novaStavka.naziv,
        tip: novaStavka.tip,
        cena: Number(novaStavka.cena) || 0
      }
    ])

    if (!error) {
      setNovaStavka({ naziv: '', tip: 'deo', cena: '' })
      const osvezeni = await ucitajDetaljneNalogeVozila(izabranoVozilo.id, setNaloziVozila)
      setAktivanNalog(osvezeni.find((n) => n.id === aktivanNalog.id))
    }
  }

  async function obrisiStavku(stavkaId) {
    await supabase.from('stavke_naloga').delete().eq('id', stavkaId)
    const osvezeni = await ucitajDetaljneNalogeVozila(izabranoVozilo.id, setNaloziVozila)
    setAktivanNalog(osvezeni.find((n) => n.id === aktivanNalog.id))
  }

  async function otpremiSliku(e) {
    const fajl = e.target.files?.[0]
    if (!fajl || !aktivanNalog) return

    setSlanjeSlike(true)
    setUploadUspesan(false)

    try {
      const kompresovaniFajl = await imageCompression(fajl, {
        maxSizeMB: 0.7,
        maxWidthOrHeight: 1600,
        useWebWorker: true
      })

      const ekstenzija = fajl.name.split('.').pop() || 'jpg'
      const putanja = `${aktivanNalog.id}/${Date.now()}.${ekstenzija}`

      const { error: uploadError } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(putanja, kompresovaniFajl)

      if (uploadError) throw uploadError

      const { data: urlData } = supabase.storage
        .from(STORAGE_BUCKET)
        .getPublicUrl(putanja)

      const { error: dbError } = await supabase.from('slike_radova').insert([
        {
          nalog_id: aktivanNalog.id,
          url_slike: urlData.publicUrl,
          opis: aktivanNalog.opis_trenutne_faze || 'Fotografija iz radionice'
        }
      ])

      if (dbError) throw dbError

      const osvezeni = await ucitajDetaljneNalogeVozila(izabranoVozilo.id, setNaloziVozila)
      setAktivanNalog(osvezeni.find((n) => n.id === aktivanNalog.id))
      setUploadUspesan(true)
      setTimeout(() => setUploadUspesan(false), 3000)
    } catch (err) {
      alert('Greška pri slanju slike: ' + err.message)
    } finally {
      setSlanjeSlike(false)
      e.target.value = ''
    }
  }

  async function obrisiSliku(slika) {
    await supabase.from('slike_radova').delete().eq('id', slika.id)
    const osvezeni = await ucitajDetaljneNalogeVozila(izabranoVozilo.id, setNaloziVozila)
    setAktivanNalog(osvezeni.find((n) => n.id === aktivanNalog.id))
  }

  function kopirajPodatkeZaKlijenta(vozilo) {
    const adresa = window.location.origin
    const tekst = `Servis Tracker — Praćenje radova\nVozilo: ${getNazivVozila(vozilo)}\nTablice: ${vozilo.tablice}\nPIN kod: ${vozilo.pin_kod || '1234'}\nLink: ${adresa}`
    navigator.clipboard.writeText(tekst)
    setKopirano(true)
    setTimeout(() => setKopirano(false), 2500)
  }

  // ==========================================
  // 1. EKRAN ZA PRIJAVU
  // ==========================================
  if (rezim === 'login') {
    return (
      <div style={stilovi.loginPozadina}>
        <div style={stilovi.loginKartica}>
          <div style={{ textAlign: 'center', marginBottom: '24px' }}>
            <div style={stilovi.logoKrug}>
              <Wrench size={28} color="#ffffff" />
            </div>
            <h1 style={{ fontSize: '24px', fontWeight: '700', color: '#0f172a' }}>
              Servis Tracker
            </h1>
            <p style={{ color: '#64748b', fontSize: '14px', marginTop: '4px' }}>
              Praćenje popravki mehanike i limarije u realnom vremenu
            </p>
          </div>

          <div style={stilovi.tabBar}>
            <button
              type="button"
              onClick={() => {
                setTabPrijava('klijent')
                setPorukaGreske('')
              }}
              style={tabPrijava === 'klijent' ? stilovi.tabAktivan : stilovi.tabNeaktivan}
            >
              <Car size={16} /> Vlasnik vozila
            </button>
            <button
              type="button"
              onClick={() => {
                setTabPrijava('majstor')
                setPorukaGreske('')
              }}
              style={tabPrijava === 'majstor' ? stilovi.tabAktivan : stilovi.tabNeaktivan}
            >
              <Lock size={16} /> Radionica
            </button>
          </div>

          {porukaGreske && <div style={stilovi.greskaBox}>{porukaGreske}</div>}

          {tabPrijava === 'klijent' ? (
            <form onSubmit={handleKlijentLogin} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={stilovi.label}>Registarska oznaka</label>
                <input
                  type="text"
                  placeholder="npr. PŽ-123-AB"
                  value={tabliceInput}
                  onChange={(e) => setTabliceInput(e.target.value)}
                  style={{ ...stilovi.input, textTransform: 'uppercase', fontWeight: '600' }}
                  required
                />
              </div>
              <div>
                <label style={stilovi.label}>PIN kod sa servisnog listića</label>
                <input
                  type="password"
                  inputMode="numeric"
                  placeholder="••••"
                  maxLength={6}
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  style={{ ...stilovi.input, letterSpacing: '4px', fontSize: '18px' }}
                  required
                />
              </div>
              <button type="submit" disabled={ucitavanje} style={stilovi.primarnoDugme}>
                {ucitavanje ? 'Provera...' : 'Proveri status vozila'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleMajstorLogin} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={stilovi.label}>PIN kod radionice</label>
                <input
                  type="password"
                  inputMode="numeric"
                  placeholder="Unesite PIN majstora"
                  value={majstorPinInput}
                  onChange={(e) => setMajstorPinInput(e.target.value)}
                  style={{ ...stilovi.input, letterSpacing: '4px', fontSize: '18px' }}
                  required
                />
              </div>
              <button type="submit" style={stilovi.primarnoDugme}>
                Ulaz u radionički panel
              </button>
            </form>
          )}
        </div>
      </div>
    )
  }

  // ==========================================
  // 2. KLIJENTSKI POGLED
  // ==========================================
  if (rezim === 'klijent' && aktivnoVoziloKlijent) {
    return (
      <div style={{ minHeight: '100vh', background: '#f1f5f9', paddingBottom: '40px' }}>
        <header style={stilovi.header}>
          <div style={stilovi.kontejnerFlex}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Car size={24} color="#2563eb" />
              <div>
                <div style={{ fontWeight: '700', fontSize: '17px' }}>
                  {getNazivVozila(aktivnoVoziloKlijent)} {aktivnoVoziloKlijent.godiste ? `(${aktivnoVoziloKlijent.godiste})` : ''}
                </div>
                <div style={{ fontSize: '13px', color: '#64748b' }}>
                  Tablice: <strong>{aktivnoVoziloKlijent.tablice}</strong>
                  {aktivnoVoziloKlijent.win ? ` • WIN: ${aktivnoVoziloKlijent.win}` : ''}
                </div>
              </div>
            </div>
            <button
              onClick={() => {
                setRezim('login')
                setAktivnoVoziloKlijent(null)
              }}
              style={stilovi.sekundarnoDugme}
            >
              <LogOut size={16} /> Odjava
            </button>
          </div>
        </header>

        <main style={{ maxWidth: '820px', margin: '24px auto', padding: '0 16px' }}>
          {naloziKlijent.length === 0 ? (
            <div style={stilovi.kartica}>
              <p style={{ color: '#64748b', textAlign: 'center' }}>
                Trenutno nema evidentiranih radnih naloga za ovo vozilo.
              </p>
            </div>
          ) : (
            naloziKlijent.map((nalog) => {
              const jeLimarija = nalog.tip_radova === 'limarija'
              const faze = dohvatiFaze(nalog.tip_radova)
              const procenat = nalog.napredak_procenat ?? 0
              const cenaDelovi = nalog.stavke
                .filter((s) => s.tip !== 'rad')
                .reduce((z, s) => z + Number(s.cena || 0), 0)
              const cenaRad = nalog.stavke
                .filter((s) => s.tip === 'rad')
                .reduce((z, s) => z + Number(s.cena || 0), 0)
              const ukupnaCena = cenaDelovi + cenaRad

              return (
                <div key={nalog.id} style={{ ...stilovi.kartica, marginBottom: '24px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span
                        style={{
                          ...stilovi.bedz,
                          background: jeLimarija ? '#fef3c7' : '#dbeafe',
                          color: jeLimarija ? '#92400e' : '#1e40af'
                        }}
                      >
                        {jeLimarija ? <Paintbrush size={14} /> : <Wrench size={14} />}
                        {jeLimarija ? 'Limarija i farbanje' : 'Mehanika i dijagnostika'}
                      </span>
                      {nalog.created_at && (
                        <span style={{ fontSize: '12px', color: '#64748b' }}>
                          Prijem: {formatDatum(nalog.created_at)}
                        </span>
                      )}
                      {nalog.kilometraza && (
                        <span style={{ fontSize: '12px', color: '#64748b' }}>
                          • {Number(nalog.kilometraza).toLocaleString()} km
                        </span>
                      )}
                    </div>
                    <span
                      style={{
                        ...stilovi.bedz,
                        background: procenat === 100 ? '#dcfce7' : '#e0f2fe',
                        color: procenat === 100 ? '#166534' : '#0369a1'
                      }}
                    >
                      {procenat === 100 ? 'Završeno (100%)' : `U toku (${procenat}%)`}
                    </span>
                  </div>

                  <h2 style={{ fontSize: '18px', fontWeight: '700', marginBottom: '16px' }}>
                    {nalog.opis_kvara}
                  </h2>

                  {nalog.sledeci_servis_km && (
                    <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', color: '#166534', padding: '8px 12px', borderRadius: '8px', fontSize: '13px', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Gauge size={16} /> Preporuka za sledeći redovan servis na: <strong>{Number(nalog.sledeci_servis_km).toLocaleString()} km</strong>
                    </div>
                  )}

                  {/* Traka napretka 0-100% */}
                  <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '10px', border: '1px solid #e2e8f0', marginBottom: '20px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <span style={{ fontSize: '14px', fontWeight: '600', color: '#334155' }}>
                        Trenutna faza: {nalog.opis_trenutne_faze || nadjiNajbliziOpisFaze(nalog.tip_radova, procenat)}
                      </span>
                      <span style={{ fontSize: '20px', fontWeight: '800', color: procenat === 100 ? '#16a34a' : '#2563eb' }}>
                        {procenat}%
                      </span>
                    </div>

                    <div style={{ width: '100%', height: '14px', background: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${procenat}%`,
                          height: '100%',
                          background: procenat === 100 ? '#16a34a' : jeLimarija ? '#d97706' : '#2563eb',
                          transition: 'width 0.4s ease'
                        }}
                      />
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: '6px', marginTop: '14px' }}>
                      {faze.map((f) => {
                        const zavrsenaFaza = procenat >= f.procenat
                        return (
                          <div
                            key={f.procenat}
                            style={{
                              fontSize: '12px',
                              padding: '5px 8px',
                              borderRadius: '6px',
                              background: zavrsenaFaza ? '#eff6ff' : '#ffffff',
                              color: zavrsenaFaza ? '#1e3a8a' : '#94a3b8',
                              border: zavrsenaFaza ? '1px solid #bfdbfe' : '1px solid #f1f5f9',
                              fontWeight: zavrsenaFaza ? '600' : '400'
                            }}
                          >
                            {zavrsenaFaza ? '✓ ' : '○ '}
                            <strong>{f.procenat}%</strong> — {f.naziv}
                          </div>
                        )
                      })}
                    </div>
                  </div>

                  {/* Fotografije */}
                  {nalog.slike.length > 0 && (
                    <div style={{ marginBottom: '20px' }}>
                      <h3 style={{ fontSize: '15px', fontWeight: '700', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <ImageIcon size={17} /> Fotografije iz radionice ({nalog.slike.length})
                      </h3>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '10px' }}>
                        {nalog.slike.map((slika) => (
                          <div
                            key={slika.id}
                            onClick={() => setUvecanaSlika(slika.url_slike)}
                            style={{ cursor: 'pointer', borderRadius: '8px', overflow: 'hidden', border: '1px solid #e2e8f0', background: '#fff' }}
                          >
                            <img
                              src={slika.url_slike}
                              alt={slika.opis || 'Slika rada'}
                              style={{ width: '100%', height: '120px', objectFit: 'cover', display: 'block' }}
                            />
                            {slika.opis && (
                              <div style={{ padding: '6px', fontSize: '11px', color: '#475569' }}>
                                {slika.opis}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Specifikacija delova i usluga */}
                  <div>
                    <h3 style={{ fontSize: '15px', fontWeight: '700', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <FileText size={17} /> Specifikacija delova i usluga
                    </h3>
                    {nalog.stavke.length === 0 ? (
                      <p style={{ fontSize: '13px', color: '#64748b' }}>Stavke još nisu unete.</p>
                    ) : (
                      <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden' }}>
                        {nalog.stavke.map((stavka) => (
                          <div
                            key={stavka.id}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              padding: '10px 14px',
                              borderBottom: '1px solid #f1f5f9',
                              fontSize: '14px'
                            }}
                          >
                            <span>
                              <span style={{ color: '#64748b', fontSize: '12px', marginRight: '8px' }}>
                                [{stavka.tip === 'rad' ? 'Usluga' : 'Deo'}]
                              </span>
                              {stavka.naziv}
                            </span>
                            <strong>{Number(stavka.cena).toLocaleString()} RSD</strong>
                          </div>
                        ))}
                        <div style={{ padding: '10px 14px', background: '#f8fafc', borderTop: '1px solid #e2e8f0', fontSize: '13px', color: '#475569', display: 'flex', justifyContent: 'space-between' }}>
                          <span>Delovi: {cenaDelovi.toLocaleString()} RSD • Rad: {cenaRad.toLocaleString()} RSD</span>
                        </div>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            padding: '12px 14px',
                            background: '#eff6ff',
                            fontWeight: '800',
                            fontSize: '15px',
                            color: '#1e3a8a'
                          }}
                        >
                          <span>UKUPNO:</span>
                          <span>{ukupnaCena.toLocaleString()} RSD</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )
            })
          )}
        </main>

        {uvecanaSlika && (
          <div
            onClick={() => setUvecanaSlika(null)}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(0,0,0,0.85)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '20px',
              zIndex: 1000
            }}
          >
            <img src={uvecanaSlika} alt="Uvećan prikaz" style={{ maxWidth: '95%', maxHeight: '90vh', borderRadius: '8px' }} />
          </div>
        )}
      </div>
    )
  }

  // ==========================================
  // 3. RADIONIČKI PANEL
  // ==========================================
  const filtriranaVozila = svaVozila.filter((v) => {
    const naziv = getNazivVozila(v).toLowerCase()
    const tab = (v.tablice || '').toLowerCase()
    const win = (v.win || '').toLowerCase()
    const vlasnik = (v.vlasnik_ime || '').toLowerCase()
    const q = pretragaVozila.toLowerCase()
    return tab.includes(q) || naziv.includes(q) || win.includes(q) || vlasnik.includes(q)
  })

  const filtriraniNalozi = naloziVozila.filter((n) => {
    if (filterNaloga === 'aktivni') return (n.napredak_procenat ?? 0) < 100
    if (filterNaloga === 'zavrseni') return (n.napredak_procenat ?? 0) === 100
    return true
  })

  const radionicaDelovi = (aktivanNalog?.stavke || [])
    .filter((s) => s.tip !== 'rad')
    .reduce((z, s) => z + Number(s.cena || 0), 0)
  const radionicaRad = (aktivanNalog?.stavke || [])
    .filter((s) => s.tip === 'rad')
    .reduce((z, s) => z + Number(s.cena || 0), 0)
  const radionicaUkupno = radionicaDelovi + radionicaRad

  return (
    <div style={{ minHeight: '100vh', background: '#f1f5f9', paddingBottom: '40px' }}>
      <header style={stilovi.header}>
        <div style={stilovi.kontejnerFlex}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Wrench size={24} color="#2563eb" />
            <span style={{ fontWeight: '800', fontSize: '18px' }}>Servis Tracker — Radionica</span>
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button onClick={() => setPrikaziNovoVozilo(!prikaziNovoVozilo)} style={stilovi.primarnoDugmeMalo}>
              <Plus size={16} /> Novo vozilo
            </button>
            <button onClick={() => setRezim('login')} style={stilovi.sekundarnoDugme}>
              <LogOut size={16} /> Izlaz
            </button>
          </div>
        </div>
      </header>

      <main style={{ maxWidth: '1180px', margin: '24px auto', padding: '0 16px' }}>
        {prikaziNovoVozilo && (
          <div style={{ ...stilovi.kartica, marginBottom: '20px', border: '2px solid #2563eb' }}>
            <h2 style={{ fontSize: '17px', fontWeight: '700', marginBottom: '14px' }}>
              Prijem novog vozila u bazu
            </h2>
            <form onSubmit={sacuvajNovoVozilo} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
              <input
                placeholder="Marka i model (npr. Audi A4 2.0 TDI)"
                value={novoVozilo['marka model']}
                onChange={(e) => setNovoVozilo({ ...novoVozilo, 'marka model': e.target.value })}
                style={stilovi.input}
                required
              />
              <input
                placeholder="Tablice (npr. PŽ-456-CD)"
                value={novoVozilo.tablice}
                onChange={(e) => setNovoVozilo({ ...novoVozilo, tablice: e.target.value })}
                style={{ ...stilovi.input, textTransform: 'uppercase' }}
                required
              />
              <input
                placeholder="Broj šasije (WIN / VIN)"
                value={novoVozilo.win}
                onChange={(e) => setNovoVozilo({ ...novoVozilo, win: e.target.value })}
                style={{ ...stilovi.input, textTransform: 'uppercase' }}
              />
              <input
                type="number"
                placeholder="Godište"
                value={novoVozilo.godiste}
                onChange={(e) => setNovoVozilo({ ...novoVozilo, godiste: e.target.value })}
                style={stilovi.input}
              />
              <input
                placeholder="Ime vlasnika"
                value={novoVozilo.vlasnik_ime}
                onChange={(e) => setNovoVozilo({ ...novoVozilo, vlasnik_ime: e.target.value })}
                style={stilovi.input}
              />
              <input
                placeholder="Telefon vlasnika"
                value={novoVozilo.vlasnik_telefon}
                onChange={(e) => setNovoVozilo({ ...novoVozilo, vlasnik_telefon: e.target.value })}
                style={stilovi.input}
              />
              <input
                placeholder="PIN za klijenta"
                value={novoVozilo.pin_kod}
                onChange={(e) => setNovoVozilo({ ...novoVozilo, pin_kod: e.target.value })}
                style={stilovi.input}
                required
              />
              <div style={{ display: 'flex', gap: '8px' }}>
                <button type="submit" style={stilovi.primarnoDugme}>Sačuvaj</button>
                <button type="button" onClick={() => setPrikaziNovoVozilo(false)} style={stilovi.sekundarnoDugme}>
                  Otkaži
                </button>
              </div>
            </form>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px', alignItems: 'start' }}>
          {/* Leva kolona: lista vozila */}
          <div style={{ ...stilovi.kartica, maxWidth: '380px', width: '100%' }}>
            <div style={{ position: 'relative', marginBottom: '12px' }}>
              <Search size={16} color="#94a3b8" style={{ position: 'absolute', left: '10px', top: '11px' }} />
              <input
                placeholder="Pretraži tablice, model, WIN, vlasnika..."
                value={pretragaVozila}
                onChange={(e) => setPretragaVozila(e.target.value)}
                style={{ ...stilovi.input, paddingLeft: '32px' }}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '72vh', overflowY: 'auto' }}>
              {filtriranaVozila.map((v) => {
                const selektovano = izabranoVozilo?.id === v.id
                return (
                  <div
                    key={v.id}
                    onClick={() => izaberiVoziloURadionici(v)}
                    style={{
                      padding: '12px',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      border: selektovano ? '2px solid #2563eb' : '1px solid #e2e8f0',
                      background: selektovano ? '#eff6ff' : '#ffffff'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <strong style={{ fontSize: '15px' }}>{v.tablice || 'Bez tablica'}</strong>
                      {v.pin_kod && (
                        <span style={{ fontSize: '11px', background: '#e2e8f0', padding: '2px 6px', borderRadius: '4px' }}>
                          PIN: {v.pin_kod}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '13px', color: '#334155', marginTop: '2px', fontWeight: '600' }}>
                      {getNazivVozila(v)} {v.godiste ? `(${v.godiste})` : ''}
                    </div>
                    {v.win && <div style={{ fontSize: '11px', color: '#64748b' }}>WIN: {v.win}</div>}
                    {(v.vlasnik_ime || v.vlasnik_telefon) && (
                      <div style={{ fontSize: '11px', color: '#475569', marginTop: '2px' }}>
                        {v.vlasnik_ime} {v.vlasnik_telefon ? `• ${v.vlasnik_telefon}` : ''}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {/* Desna kolona: detalji vozila i radni nalozi */}
          <div style={{ gridColumn: 'span 2' }}>
            {!izabranoVozilo ? (
              <div style={{ ...stilovi.kartica, textAlign: 'center', padding: '50px 20px', color: '#64748b' }}>
                <Car size={40} color="#cbd5e1" style={{ marginBottom: '10px' }} />
                <p>Izaberite vozilo sa leve strane ili dodajte novo vozilo.</p>
              </div>
            ) : (
              <div style={stilovi.kartica}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', paddingBottom: '16px', borderBottom: '1px solid #e2e8f0' }}>
                  <div>
                    <h2 style={{ fontSize: '20px', fontWeight: '800' }}>
                      {getNazivVozila(izabranoVozilo)} {izabranoVozilo.godiste ? `(${izabranoVozilo.godiste})` : ''}
                    </h2>
                    <p style={{ fontSize: '13px', color: '#475569', marginTop: '3px' }}>
                      Tablice: <strong>{izabranoVozilo.tablice}</strong>
                      {izabranoVozilo.win ? ` • WIN: ${izabranoVozilo.win}` : ''}
                      {izabranoVozilo.pin_kod ? ` • PIN klijenta: ${izabranoVozilo.pin_kod}` : ''}
                    </p>
                    {(izabranoVozilo.vlasnik_ime || izabranoVozilo.vlasnik_telefon) && (
                      <p style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                        Vlasnik: {izabranoVozilo.vlasnik_ime || '—'} {izabranoVozilo.vlasnik_telefon ? `(${izabranoVozilo.vlasnik_telefon})` : ''}
                      </p>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => setPrikaziListic(!prikaziListic)}
                      style={stilovi.sekundarnoDugme}
                      title="Servisni listić sa PIN kodom za klijenta"
                    >
                      <ClipboardList size={15} /> Servisni listić
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrikaziNoviNalog(!prikaziNoviNalog)}
                      style={stilovi.primarnoDugmeMalo}
                    >
                      <Plus size={16} /> Novi radni nalog
                    </button>
                    <button
                      type="button"
                      onClick={() => obrisiVozilo(izabranoVozilo)}
                      style={{ ...stilovi.sekundarnoDugme, color: '#dc2626', borderColor: '#fecaca' }}
                      title="Obriši vozilo"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                {/* Kartica servisnog listića za klijenta (štampa / kopiranje za Viber/SMS) */}
                {prikaziListic && (
                  <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '10px', padding: '16px', marginTop: '16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                      <div>
                        <div style={{ fontWeight: '800', fontSize: '15px', color: '#1e3a8a' }}>
                          Pristupni podaci za vlasnika vozila
                        </div>
                        <div style={{ fontSize: '13px', color: '#1e40af', marginTop: '4px' }}>
                          Vozilo: <strong>{getNazivVozila(izabranoVozilo)}</strong> • Tablice: <strong>{izabranoVozilo.tablice}</strong> • PIN: <strong style={{ fontSize: '16px', letterSpacing: '2px' }}>{izabranoVozilo.pin_kod || '1234'}</strong>
                        </div>
                        <div style={{ fontSize: '12px', color: '#3b82f6', marginTop: '2px' }}>
                          Adresa aplikacije: {window.location.origin}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          onClick={() => kopirajPodatkeZaKlijenta(izabranoVozilo)}
                          style={stilovi.primarnoDugmeMalo}
                        >
                          {kopirano ? <Check size={15} /> : <Copy size={15} />}
                          {kopirano ? 'Kopirano!' : 'Kopiraj za Viber / SMS'}
                        </button>
                        <button
                          type="button"
                          onClick={() => window.print()}
                          style={stilovi.sekundarnoDugme}
                        >
                          <Printer size={15} /> Štampaj
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Forma za novi radni nalog */}
                {prikaziNoviNalog && (
                  <form
                    onSubmit={kreirajRadniNalog}
                    style={{ background: '#f8fafc', padding: '16px', borderRadius: '8px', border: '1px solid #cbd5e1', marginTop: '16px' }}
                  >
                    <h3 style={{ fontSize: '15px', fontWeight: '700', marginBottom: '12px' }}>Otvaranje novog radnog naloga</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '10px' }}>
                      <button
                        type="button"
                        onClick={() => setNoviNalog({ ...noviNalog, tip_radova: 'mehanika' })}
                        style={{
                          padding: '10px',
                          borderRadius: '8px',
                          border: noviNalog.tip_radova === 'mehanika' ? '2px solid #2563eb' : '1px solid #cbd5e1',
                          background: noviNalog.tip_radova === 'mehanika' ? '#dbeafe' : '#fff',
                          fontWeight: '600',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px'
                        }}
                      >
                        <Wrench size={16} /> Mehanika i dijagnostika
                      </button>
                      <button
                        type="button"
                        onClick={() => setNoviNalog({ ...noviNalog, tip_radova: 'limarija' })}
                        style={{
                          padding: '10px',
                          borderRadius: '8px',
                          border: noviNalog.tip_radova === 'limarija' ? '2px solid #d97706' : '1px solid #cbd5e1',
                          background: noviNalog.tip_radova === 'limarija' ? '#fef3c7' : '#fff',
                          fontWeight: '600',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px'
                        }}
                      >
                        <Paintbrush size={16} /> Limarija i farbanje
                      </button>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '10px', marginBottom: '10px' }}>
                      <input
                        placeholder="Opis posla / kvara (npr. Veliki servis ili farbanje krila)"
                        value={noviNalog.opis_kvara}
                        onChange={(e) => setNoviNalog({ ...noviNalog, opis_kvara: e.target.value })}
                        style={stilovi.input}
                        required
                      />
                      <input
                        type="number"
                        placeholder="Trenutna km"
                        value={noviNalog.kilometraza}
                        onChange={(e) => setNoviNalog({ ...noviNalog, kilometraza: e.target.value })}
                        style={stilovi.input}
                      />
                      <input
                        type="number"
                        placeholder="Sledeći servis km"
                        value={noviNalog.sledeci_servis_km}
                        onChange={(e) => setNoviNalog({ ...noviNalog, sledeci_servis_km: e.target.value })}
                        style={stilovi.input}
                      />
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button type="submit" style={stilovi.primarnoDugmeMalo}>Kreiraj nalog</button>
                      <button type="button" onClick={() => setPrikaziNoviNalog(false)} style={stilovi.sekundarnoDugme}>Otkaži</button>
                    </div>
                  </form>
                )}

                {/* Filter i lista naloga */}
                {naloziVozila.length > 0 && (
                  <div style={{ marginTop: '16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
                      <span style={{ fontSize: '12px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>
                        Radni nalozi ({filtriraniNalozi.length})
                      </span>
                      <div style={{ display: 'flex', gap: '4px' }}>
                        {[
                          { id: 'svi', label: 'Svi' },
                          { id: 'aktivni', label: 'U toku' },
                          { id: 'zavrseni', label: 'Završeni' }
                        ].map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setFilterNaloga(f.id)}
                            style={{
                              padding: '4px 10px',
                              borderRadius: '6px',
                              fontSize: '12px',
                              cursor: 'pointer',
                              border: '1px solid #cbd5e1',
                              background: filterNaloga === f.id ? '#0f172a' : '#fff',
                              color: filterNaloga === f.id ? '#fff' : '#334155',
                              fontWeight: '600'
                            }}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {filtriraniNalozi.map((n) => {
                        const jeLim = n.tip_radova === 'limarija'
                        const izabran = aktivanNalog?.id === n.id
                        return (
                          <button
                            key={n.id}
                            onClick={() => setAktivanNalog(n)}
                            style={{
                              padding: '8px 12px',
                              borderRadius: '8px',
                              border: izabran ? '2px solid #0f172a' : '1px solid #cbd5e1',
                              background: izabran ? '#f8fafc' : '#fff',
                              cursor: 'pointer',
                              fontSize: '13px',
                              fontWeight: '600',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px'
                            }}
                          >
                            {jeLim ? <Paintbrush size={14} color="#d97706" /> : <Wrench size={14} color="#2563eb" />}
                            {n.opis_kvara.slice(0, 32)} ({n.napredak_procenat ?? 0}%)
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* Uređivanje izabranog radnog naloga */}
                {aktivanNalog && (
                  <div style={{ marginTop: '20px' }}>
                    <div style={{ background: '#f8fafc', padding: '16px', borderRadius: '10px', border: '1px solid #cbd5e1', marginBottom: '20px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                        <span style={{ fontWeight: '700', fontSize: '15px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <Sliders size={17} /> Podešavanje napretka ({aktivanNalog.tip_radova === 'limarija' ? 'Limarija i farbanje' : 'Mehanika'})
                        </span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <span style={{ fontSize: '22px', fontWeight: '800', color: (aktivanNalog.napredak_procenat ?? 0) === 100 ? '#16a34a' : '#2563eb' }}>
                            {aktivanNalog.napredak_procenat ?? 0}%
                          </span>
                          <button
                            type="button"
                            onClick={() => obrisiNalog(aktivanNalog)}
                            style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', padding: '4px' }}
                            title="Obriši ovaj radni nalog"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>

                      <input
                        type="range"
                        min="0"
                        max="100"
                        step="5"
                        value={aktivanNalog.napredak_procenat ?? 0}
                        onChange={(e) => azurirajNapredak(aktivanNalog.id, e.target.value)}
                        style={{ width: '100%', cursor: 'pointer', marginBottom: '12px' }}
                      />

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px', marginBottom: '14px' }}>
                        <div>
                          <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>
                            Opis trenutne faze (vidi klijent):
                          </label>
                          <input
                            type="text"
                            value={aktivanNalog.opis_trenutne_faze || ''}
                            onChange={(e) =>
                              setAktivanNalog({ ...aktivanNalog, opis_trenutne_faze: e.target.value })
                            }
                            onBlur={(e) =>
                              azurirajNapredak(aktivanNalog.id, aktivanNalog.napredak_procenat ?? 0, e.target.value)
                            }
                            style={{ ...stilovi.input, marginTop: '4px', background: '#fff' }}
                          />
                        </div>
                        <div>
                          <label style={{ fontSize: '12px', fontWeight: '600', color: '#475569' }}>
                            Sledeći redovan servis (km):
                          </label>
                          <input
                            type="number"
                            value={aktivanNalog.sledeci_servis_km || ''}
                            onChange={(e) =>
                              setAktivanNalog({ ...aktivanNalog, sledeci_servis_km: e.target.value })
                            }
                            onBlur={(e) =>
                              sacuvajDodatnaPoljaNaloga(aktivanNalog.id, {
                                sledeci_servis_km: Number(e.target.value) || null
                              })
                            }
                            style={{ ...stilovi.input, marginTop: '4px', background: '#fff' }}
                          />
                        </div>
                      </div>

                      <div style={{ marginBottom: '14px' }}>
                        <label style={{ fontSize: '12px', fontWeight: '600', color: '#92400e', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <AlertCircle size={13} /> Interna beleška majstora (klijent ovo NE vidi):
                        </label>
                        <input
                          type="text"
                          placeholder="npr. Šifra boje, dobavljač delova, momenat stezanja..."
                          value={aktivanNalog.napomena_majstora || ''}
                          onChange={(e) =>
                            setAktivanNalog({ ...aktivanNalog, napomena_majstora: e.target.value })
                          }
                          onBlur={(e) =>
                            sacuvajDodatnaPoljaNaloga(aktivanNalog.id, {
                              napomena_majstora: e.target.value
                            })
                          }
                          style={{ ...stilovi.input, marginTop: '4px', background: '#fffbeb', borderColor: '#fde68a' }}
                        />
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '6px' }}>
                        {dohvatiFaze(aktivanNalog.tip_radova).map((faza) => {
                          const aktivna = Number(aktivanNalog.napredak_procenat) === faza.procenat
                          return (
                            <button
                              key={faza.procenat}
                              type="button"
                              onClick={() => azurirajNapredak(aktivanNalog.id, faza.procenat, faza.naziv)}
                              style={{
                                textAlign: 'left',
                                padding: '7px 10px',
                                borderRadius: '6px',
                                fontSize: '12px',
                                cursor: 'pointer',
                                border: aktivna ? '2px solid #2563eb' : '1px solid #e2e8f0',
                                background: aktivna ? '#dbeafe' : '#ffffff',
                                fontWeight: aktivna ? '700' : '400'
                              }}
                            >
                              <strong>{faza.procenat}%</strong> — {faza.naziv}
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    {/* Fotografije */}
                    <div style={{ marginBottom: '20px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                        <h3 style={{ fontSize: '15px', fontWeight: '700' }}>Fotografije radova</h3>
                        <label style={stilovi.primarnoDugmeMalo}>
                          <Camera size={16} />
                          {slanjeSlike ? 'Slanje slike...' : 'Dodaj fotografiju'}
                          <input
                            type="file"
                            accept="image/*"
                            onChange={otpremiSliku}
                            disabled={slanjeSlike}
                            style={{ display: 'none' }}
                          />
                        </label>
                      </div>
                      {uploadUspesan && (
                        <div style={{ color: '#16a34a', fontSize: '13px', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <CheckCircle2 size={15} /> Slika je uspešno sačuvana i vidljiva klijentu!
                        </div>
                      )}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: '10px' }}>
                        {aktivanNalog.slike.map((s) => (
                          <div key={s.id} style={{ position: 'relative', borderRadius: '8px', overflow: 'hidden', border: '1px solid #cbd5e1' }}>
                            <img src={s.url_slike} alt="Rad" style={{ width: '100%', height: '100px', objectFit: 'cover', display: 'block' }} />
                            <button
                              type="button"
                              onClick={() => obrisiSliku(s)}
                              style={{
                                position: 'absolute',
                                top: '4px',
                                right: '4px',
                                background: 'rgba(220,38,38,0.9)',
                                color: '#fff',
                                border: 'none',
                                borderRadius: '4px',
                                padding: '4px',
                                cursor: 'pointer'
                              }}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Delovi i usluge */}
                    <div>
                      <h3 style={{ fontSize: '15px', fontWeight: '700', marginBottom: '10px' }}>Delovi i radovi na nalogu</h3>
                      <form onSubmit={dodajStavkuNaloga} style={{ display: 'grid', gridTemplateColumns: '110px 1fr 120px 90px', gap: '8px', marginBottom: '12px' }}>
                        <select
                          value={novaStavka.tip}
                          onChange={(e) => setNovaStavka({ ...novaStavka, tip: e.target.value })}
                          style={stilovi.input}
                        >
                          <option value="deo">Deo</option>
                          <option value="rad">Usluga</option>
                        </select>
                        <input
                          placeholder="Naziv dela ili usluge"
                          value={novaStavka.naziv}
                          onChange={(e) => setNovaStavka({ ...novaStavka, naziv: e.target.value })}
                          style={stilovi.input}
                          required
                        />
                        <input
                          type="number"
                          placeholder="Cena (RSD)"
                          value={novaStavka.cena}
                          onChange={(e) => setNovaStavka({ ...novaStavka, cena: e.target.value })}
                          style={stilovi.input}
                          required
                        />
                        <button type="submit" style={stilovi.primarnoDugmeMalo}>Dodaj</button>
                      </form>

                      {aktivanNalog.stavke.map((st) => (
                        <div
                          key={st.id}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '8px 12px',
                            borderBottom: '1px solid #e2e8f0',
                            fontSize: '14px'
                          }}
                        >
                          <span>
                            <strong>[{st.tip === 'rad' ? 'Usluga' : 'Deo'}]</strong> {st.naziv}
                          </span>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <strong>{Number(st.cena).toLocaleString()} RSD</strong>
                            <button
                              type="button"
                              onClick={() => obrisiStavku(st.id)}
                              style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer' }}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>
                      ))}

                      {aktivanNalog.stavke.length > 0 && (
                        <div style={{ marginTop: '10px', padding: '12px', background: '#f8fafc', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', fontSize: '14px' }}>
                          <span style={{ color: '#475569' }}>
                            Delovi: <strong>{radionicaDelovi.toLocaleString()} RSD</strong> • Usluge: <strong>{radionicaRad.toLocaleString()} RSD</strong>
                          </span>
                          <span style={{ fontSize: '16px', fontWeight: '800', color: '#0f172a' }}>
                            Ukupno: {radionicaUkupno.toLocaleString()} RSD
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  )
}

const stilovi = {
  loginPozadina: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '16px',
    background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)'
  },
  loginKartica: {
    width: '100%',
    maxWidth: '410px',
    background: '#ffffff',
    borderRadius: '14px',
    padding: '28px',
    boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)'
  },
  logoKrug: {
    width: '54px',
    height: '54px',
    borderRadius: '50%',
    background: '#2563eb',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    margin: '0 auto 12px'
  },
  tabBar: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '8px',
    background: '#f1f5f9',
    padding: '4px',
    borderRadius: '8px',
    marginBottom: '18px'
  },
  tabAktivan: {
    padding: '8px',
    borderRadius: '6px',
    border: 'none',
    background: '#ffffff',
    color: '#0f172a',
    fontWeight: '600',
    fontSize: '14px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px',
    boxShadow: '0 1px 2px rgba(0,0,0,0.08)'
  },
  tabNeaktivan: {
    padding: '8px',
    borderRadius: '6px',
    border: 'none',
    background: 'transparent',
    color: '#64748b',
    fontWeight: '500',
    fontSize: '14px',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px'
  },
  label: {
    display: 'block',
    fontSize: '13px',
    fontWeight: '600',
    color: '#334155',
    marginBottom: '5px'
  },
  input: {
    width: '100%',
    padding: '10px 12px',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    fontSize: '14px',
    outline: 'none'
  },
  primarnoDugme: {
    width: '100%',
    padding: '11px',
    borderRadius: '8px',
    border: 'none',
    background: '#2563eb',
    color: '#ffffff',
    fontWeight: '600',
    fontSize: '15px',
    cursor: 'pointer'
  },
  primarnoDugmeMalo: {
    padding: '8px 14px',
    borderRadius: '8px',
    border: 'none',
    background: '#2563eb',
    color: '#ffffff',
    fontWeight: '600',
    fontSize: '13px',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '6px'
  },
  sekundarnoDugme: {
    padding: '8px 12px',
    borderRadius: '8px',
    border: '1px solid #cbd5e1',
    background: '#ffffff',
    color: '#334155',
    fontWeight: '600',
    fontSize: '13px',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px'
  },
  greskaBox: {
    background: '#fee2e2',
    color: '#991b1b',
    padding: '10px 12px',
    borderRadius: '8px',
    fontSize: '13px',
    marginBottom: '14px'
  },
  header: {
    background: '#ffffff',
    borderBottom: '1px solid #e2e8f0',
    padding: '14px 16px'
  },
  kontejnerFlex: {
    maxWidth: '1180px',
    margin: '0 auto',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  kartica: {
    background: '#ffffff',
    borderRadius: '12px',
    padding: '20px',
    border: '1px solid #e2e8f0',
    boxShadow: '0 1px 3px rgba(0,0,0,0.04)'
  },
  bedz: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '5px',
    padding: '4px 10px',
    borderRadius: '999px',
    fontSize: '12px',
    fontWeight: '600'
  }
}