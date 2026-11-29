## Inspiració

La Paeria va portar a la HackEPS 2026 un repte poc habitual: no una aplicació que trobi *la resposta correcta*, sinó una experiència que ajudi a entendre que **conviure vol dir prendre decisions que mai no agraden a tothom**.

Tots en coneixem exemples. Tancar les terrasses a les 23 h deixa dormir els veïns, però també buida la plaça on es troben els joves i treu al bar les seves millors hores. Més patrulles fan que algunes persones se sentin més segures i que d'altres se sentin vigilades. Treure bancs "perquè ningú hi dormi" també deixa una dona de 74 anys sense on descansar.

Volíem un joc on aquests equilibris es *notessin*: on els números es moguin davant teu i les persones afectades et responguin.

## Què fa

**Convivència en Joc** és un mapa 3D dels deu barris de Lleida amb dos rols:

- **Ajuntament.** Veu com està de satisfet cada col·lectiu, per barri i per tema, on hi ha més diferència entre col·lectius i quines queixes s'acumulen. Pot simular una proposta pendent (el mapa es torna a pintar), escoltar com hi reacciona cada col·lectiu, demanar a una mediadora amb IA una versió que més gent pugui acceptar, i després validar-la, rebutjar-la o desfer la decisió.
- **Ciutadania.** Entra de manera anònima, vota propostes i escriu propostes o queixes noves amb les seves paraules. I pot jugar al **simulador**: activar i desactivar propostes en una Lleida simulada i veure com es mouen els indicadors i una nota de convivència de 0 a 100.

La ciutat la comparteixen **dotze col·lectius**. Cadascun té un personatge, els interessos que defensa i matisos que eviten que es converteixi en un estereotip:

| Col·lectiu | Personatge | Què defensa |
|---|---|---|
| Veïnat resident | Josep, 48 anys | Descansar, carrers nets, que l'escoltin abans de decidir |
| Gent gran | Rosa, 74 | Bancs, ombra, carrers sense obstacles, companyia |
| Joves | Pau, 20 | Llocs per trobar-se sense haver de gastar diners |
| Adolescents | Nora, 14 | Un lloc on estar a la tarda i veu pròpia |
| Famílies i infants | Marta, 39 | Espais de joc gratuïts i segurs, camins escolars segurs |
| Dones | Laia, 34 | Moure's a qualsevol hora sense por, una ciutat pensada per a les cures |
| Persones amb discapacitat | Àlex, 45 | Accessibilitat universal i autonomia |
| Vianants, ciclistes i usuaris del bus | Sara, 33 | Voreres lliures, carrils bici, parades il·luminades |
| Comerç de proximitat i hostaleria | Jordi, 52 | Carrers amb vida i llocs de feina al barri |
| Veïnat d'origen divers | Youssef, 34 | Fer servir l'espai públic com qualsevol veí, sense ser assenyalat |
| Persones sense llar i temporeres | Mamadou, 29 | Un lloc digne per dormir i dutxar-se |
| Entitats i mediació comunitària | Dolors, 56 | Parlar abans de sancionar |

Cap col·lectiu és "el problema": tothom guanya en algunes decisions i perd en d'altres.

## Com l'hem fet

### La regla que ho va decidir tot: la IA no s'inventa números

Un **motor determinista** en TypeScript pur (sense dependències i amb 46 tests) calcula tots els efectes. Cada barri $z$ té sis indicadors (soroll, neteja, seguretat percebuda, vida i activitat, accessibilitat i activitat econòmica), de dia i de nit per separat. Cada col·lectiu $p$ té una sensibilitat $s_{p,i} \in [-1, 1]$ a cada indicador $I_i$, que pot canviar de nit: a les 2 de la matinada la Rosa vol silenci, no vida al carrer.

La puntuació d'un col·lectiu combina els indicadors amb un efecte directe $m_p$ de mesures concretes:

$$x_p = \frac{\sum_i s_{p,i}\,(I_i - 50)}{\sum_i |s_{p,i}|} + m_p$$

i la satisfacció segueix una corba suau, perquè els canvis pesin més a prop del punt neutre:

$$S_p = 50 + 50\,\tanh\!\left(\frac{2\,x_p}{50}\right)$$

Quan un col·lectiu reacciona a una proposta, **les pèrdues pesen el doble que els guanys** (aversió a la pèrdua, segons Kahneman i Tversky):

$$\Delta x_p^{\text{percebut}} = \sum_k \begin{cases} c_k & c_k \ge 0 \\ \lambda\, c_k & c_k < 0 \end{cases}, \qquad \lambda = 2$$

Un col·lectiu accepta una proposta si la pèrdua que percep no supera els 3 punts. El **consens** és la proporció de gent que l'accepta, ponderada per quant fa servir cada col·lectiu aquell lloc en aquella franja:

$$\text{consens} = \frac{\sum_p w_{p,z,t}\;\mathbb{1}[\Delta S_p \ge -3]}{\sum_p w_{p,z,t}}$$

i l'**equitat** és $100 - (\max_p \bar S_p - \min_p \bar S_p)$ a tota la ciutat. Algunes mesures, a més, **traslladen el problema al barri del costat**: si tanques les terrasses, part del soroll reapareix al barri veí el torn següent. El catàleg té 22 mesures, des de l'horari de les terrasses i les càmeres fins a una pista esportiva oberta o una taula de convivència del barri.

### On entra la IA

La IA treballa *al voltant* del motor. Totes les seves respostes són JSON validat amb Zod.

- **Google Gemini** modera les queixes i les propostes (problemes d'espais, serveis o comportaments, mai de grups de persones), tradueix el text lliure a mesures del catàleg, avisa quan ja existeix una proposta semblant, recomana actuacions a l'Ajuntament i escriu la reacció de cada col·lectiu a partir dels resultats del motor.
- **Mastra** fa funcionar la mediadora: un agent l'única eina del qual és el nostre motor. Prova versions de la proposta (afegir, treure o suavitzar mesures) i torna la que accepten més col·lectius. El servidor **torna a simular** el resultat abans d'ensenyar-lo. Tancar les terrasses de la plaça de Ricard Vinyes comença amb un 46% d'acord; la mediadora sol arribar a entre el 68% i el 100%.
- **ElevenLabs** (`eleven_v3`) dona una veu en català a cada col·lectiu. Totes les respostes de la IA i tots els àudios es desen, de manera que una demo assajada funciona fins i tot sense wifi.

### Privacitat des del disseny

- L'inici de sessió amb **Auth0** (codi per correu, sense contrasenya), a més d'un codi per SMS i idCAT / VÀLid simulats, comprova que ets una persona, però no qui ets. El servidor verifica el token i només en guarda una empremta HMAC: la mateixa persona té sempre la mateixa empremta, i per tant una sola veu. No es desa mai cap correu ni cap telèfon.
- Les queixes només es mostren agregades, a partir de 10 persones. Una onada de 5 o més queixes iguals en 10 minuts queda en revisió en lloc de moure els indicadors. Un col·lectiu amb menys de 10 respostes en un barri surt com a "dades insuficients".
- Enlloc no surten noms de persones reals: només col·lectius.

**Tecnologies:** monorepositori en TypeScript · React + Vite + Tailwind · Mapbox GL / MapLibre (mapa 3D de Lleida) · Hono · Zod · Vitest · Gemini · Mastra · ElevenLabs · Auth0.

## Reptes que hem trobat

- **Que la IA no fes trampes.** Al principi, el model "estimava" els impactes sense cap problema. La decisió clau va ser portar tots els números al motor i deixar a la IA la feina de traduir, explicar i negociar. Com que la mediadora no és determinista, no ens refiem mai del que diu: el servidor torna a passar pel motor qualsevol cosa que proposi.
- **No caure en caricatures.** És fàcil modelar "joves = soroll" o "persones sense llar = problema". Cada col·lectiu té interessos que *defensa* i matisos que van contra el tòpic: a la Rosa li agrada que la plaça tingui vida de dia, i el Youssef vol el carrer tranquil perquè els seus fills hi dormen. La IA té instruccions de defensar cada col·lectiu sense culpar-ne mai cap altre.
- **Més col·lectius van canviar la història.** Quan vam separar el veïnat resident com a col·lectiu propi, el conflicte principal a Ricard Vinyes va passar de "joves contra gent gran" a "joves contra veïnat", que és justament l'exemple de les bases de la Paeria.
- **Finestres emergents a l'iPhone.** La finestra d'Auth0 s'obria *després* de carregar la llibreria, i Safari la bloquejava. Ho vam resoldre obrint la finestra en el mateix moment del clic i passant-la a la llibreria.
- **Plans gratuïts.** El pla gratuït de Gemini permet 15 peticions per minut, i una mediació en gasta unes quantes. El pla gratuït d'ElevenLabs no deixa fer servir les veus de la Voice Library per API, així que el servidor detecta l'error i passa a veus genèriques que també parlen en català.

## Del que n'estem orgullosos

- Cada número de la pantalla es pot explicar amb una fórmula.
- La mesura més reveladora va ser *treure bancs i posar mobiliari antiacampada*: alguns veïns hi guanyen una mica, mentre que les persones sense llar, la gent gran i les persones en cadira de rodes hi perden. No va caldre explicar què és l'arquitectura hostil: ho explicaven les barres de la pantalla.
- Un simulador que poden fer servir tant una noia de 14 anys com un tècnic de l'Ajuntament.

## Què hem après

- Fer primer el motor va fer que la IA fos de fiar: el model explica i negocia, però no decideix.
- L'aversió a la pèrdua va ser el canvi que va fer que els resultats semblessin *reals*.
- La inclusió és una decisió sobre les dades abans que una decisió de disseny: un col·lectiu que no és al model no pot perdre, i per tant ningú no se n'adona quan perd.
- Les eines cíviques han de ser anònimes des del disseny, no com un afegit.

## Què ve ara

- Substituir els valors inicials simulats per dades obertes de la Paeria i opinions reals de la ciutadania.
- Portar el simulador a escoles i associacions de veïns com a eina de mediació.
- Que els col·lectius debatin entre ells, i no només reaccionin a l'Ajuntament.
