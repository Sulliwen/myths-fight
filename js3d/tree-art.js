/* =====================================================================
 * Myths Fight 3D — tree-art.js
 * Drawings of the skill tree (docs/24): the medal of a skill, as SVG, and the tree of each sky, painted on a canvas. No rule here: js/skills.js, js3d/lineage-ui.js.
 * ===================================================================== */
const TreeArt = (function () {
  const TIER = [0, 1, 1, 2, 2, 3, 3, 4];
  /* One species per sky. bark: dark, mid, light ; leaf: colours ; size: length and width of a leaf ; fruit ; ground. */
  const SKIES = {
    olympe: { nom: () => tr("L'olivier d'Athéna"), bark: ['#2B211C', '#6E5A48', '#B59C7C'], leaf: ['#4C6B45', '#6F8F5A', '#9DB785', '#CBD9B2'], size: [15, 4.2], fruit: '#3A2348', ground: ['#5A5348', '#1C1A24'] },
    asgard: { nom: () => tr('Yggdrasil'), bark: ['#171B24', '#46505E', '#93A5B5'], leaf: ['#1F5A5C', '#2F8472', '#52BC96', '#B4F3D6'], size: [14, 5.5], fruit: '', ground: ['#B9C9DA', '#1B2638'] },
    khemet: { nom: () => tr("L'arbre ished"), bark: ['#2E1A10', '#85552F', '#D09A5C'], leaf: ['#2C5A2E', '#4C8238', '#8BAC3C', '#DCC552'], size: [16, 8], fruit: '#F2B32E', ground: ['#A9793F', '#1B1712'] },
    svarga: { nom: () => tr('Kalpavriksha'), bark: ['#3A1C14', '#9A5A2E', '#F0BC68'], leaf: ['#A83E62', '#DE7396', '#F6B6C8', '#FFE1A0'], size: [12, 8.5], fruit: '#FFD45E', ground: ['#5E6A30', '#241518'] },
  };
  // same metals as the card frames of the game (js3d/card-face.js)
  const METALS = { 1: ['#8D7A5C', '#DCCDB0', '#FFFAF0', '#40302F'], 2: ['#6B3714', '#C98A4B', '#FFD9A8', '#5A1A16'], 3: ['#46658C', '#A9C6E6', '#FFFFFF', '#17284F'], 4: ['#8A5208', '#F2C14E', '#FFF6C8', '#4D1230'], 0: ['#3B343E', '#6B626D', '#958B96', '#241C28'] };
  const around = (n, f) => Array.from({ length: n }, (_, i) => f(i * 360 / n, i)).join('');
  const L = (d, w) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const drop = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-10Q8 1 8 6A8 8 0 0 1-8 6Q-8 1 0-10Z"/>`;
  const ICONS = {
    nose: `<path fill-rule="evenodd" d="M8 40Q4 30 9 21L13 6L23 13Q32 14 36 21L45 24Q47 31 41 34L30 36Q26 43 27 46H10ZM26 20A2.600 2.600 0 1 0 26.100 20ZM39 24Q37 27 41 29L45 27V24Z"/>${L('M34 5Q38 8 36 12M42 6Q46 10 43 16', 3)}`,
    collar: `<circle cx="24" cy="24" r="11" fill="none" stroke="currentColor" stroke-width="5"/>${around(8, a => `<path transform="rotate(${a} 24 24)" d="M20 11L24 2L28 11Z"/>`)}`,
    leap: `${L('M7 37Q12 9 32 17', 5)}<path d="M43 27L25 25L36 9Z"/>${L('M17 39H25M31 39H40', 3)}`,
    bone: `<g transform="rotate(-42 24 24)"><path d="M12 20H36V28H12Z"/><circle cx="10" cy="19" r="6"/><circle cx="10" cy="29" r="6"/><circle cx="38" cy="19" r="6"/><circle cx="38" cy="29" r="6"/></g>`,
    fang: `<path d="M6 8H42V14Q36 17 32 15Q32 31 24 43Q16 31 16 15Q12 17 6 14Z"/>`,
    chain: `<g fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"><rect x="4" y="25" width="20" height="12" rx="6" transform="rotate(-38 14 31)"/><path d="M27 14L33 9Q40 5 43 11Q45 15 40 20L36 24"/><path d="M24 7L22 3M31 28L36 32"/></g>`,
    maw: `<path d="M5 8H43V15L38 25L33 15L28.500 27L24 15L19.500 27L15 15L10 25L5 15Z"/><path d="M8 42H40V37L36 30L31 37L24 30L17 37L12 30L8 37Z"/>`,
    bull: `<path d="M5 8Q8 21 17 19Q24 15 31 19Q40 21 43 8Q47 26 33 28L30 39Q24 44 18 39L15 28Q1 26 5 8Z"/>`,
    eyes: `<path fill-rule="evenodd" d="M4 16Q24-2 44 16Q24 32 4 16ZM24 8A7.500 7.500 0 1 0 24.100 8Z"/><circle cx="24" cy="15.500" r="3.500"/>${L('M6 34Q24 46 42 34M14 39L12 43M24 41V45M34 39L36 43', 3)}`,
    snake: `${L('M10 42Q34 44 33 33Q32 25 20 25Q9 24 13 14Q17 7 29 11', 6)}<path d="M26 4L41 10Q43 15 37 17L26 17Z"/>${L('M41 13L46 15', 2)}`,
    drops: `${drop(24, 15, 1.15)}${drop(12, 33, .8)}${drop(36, 33, .8)}`,
    howl: `<path d="M4 46Q8 34 5 24L2 11L13 17L27 7L31 11L22 20L31 25L28 30L20 30Q19 40 22 46Z"/>${L('M33 17Q36 20 34 24M38 12Q43 19 40 28M43 7Q50 19 46 32', 3)}`,
    gate: `<path d="M4 16L24 4L44 16V20H4Z"/><path d="M7 22H13V40H7ZM35 22H41V40H35ZM4 41H44V45H4ZM18 22H21V40H18ZM22.500 22H25.500V40H22.500ZM27 22H30V40H27Z"/>`,
    key: `<g transform="rotate(40 24 24)"><circle cx="24" cy="11" r="7.500" fill="none" stroke="currentColor" stroke-width="5"/><path d="M21.500 18H26.500V45H21.500ZM26 33H35V38H26ZM26 40H33V45H26Z"/></g>`,
    tail: `${L('M6 42Q38 44 38 27Q38 13 26 14Q17 16 20 24', 6)}<path d="M12 24H29L21 36Z"/>`,
    spear: `<g transform="rotate(45 24 24)"><path d="M24-4L31 10L26.500 16V52H21.500V16L17 10Z"/></g>`,
    shield: `<path fill-rule="evenodd" d="M24 4A20 20 0 1 0 24.100 4ZM24 9A15 15 0 1 1 23.900 9Z"/><circle cx="24" cy="24" r="8"/>`,
    run: `<path d="M17 5H29L28 24L42 32Q46 35 43 40H17Q13 40 13 35Z"/>${L('M2 14H11M4 23H11M2 32H9', 3)}`,
    wall: `<circle cx="33" cy="24" r="13"/><circle cx="15" cy="24" r="15" fill="#1C1018"/><circle cx="15" cy="24" r="13"/><g fill="#1C1018"><circle cx="15" cy="24" r="4"/><circle cx="37" cy="24" r="3"/></g>`,
    rows: `${[0, 13, 26].map(y => `<path d="M3 ${y + 9}H30V${y + 4}L45 ${y + 11}L30 ${y + 18}V${y + 13}H3Z"/>`).join('')}`,
    butt: `<path d="M21 2H27V17H32V22H16V17H21ZM17 25H31L24 47Z"/>`,
    ant: `<circle cx="24" cy="9" r="6"/><circle cx="24" cy="21" r="5.500"/><ellipse cx="24" cy="36" rx="8" ry="10"/>${L('M20 4L15 0M28 4L33 0M19 20L9 13M29 20L39 13M19 23H7M29 23H41M20 26L10 36M28 26L38 36', 2.600)}`,
    teeth: `<path d="M4 6Q12 1 18 7Q19 20 11 29Q3 19 4 6ZM30 6Q38 1 44 7Q45 20 37 29Q29 19 30 6ZM17 24Q24 18 31 24Q32 36 24 46Q16 36 17 24Z"/>`,
    kneel: `<path d="M6 13A15 17 0 1 0 6.100 13Z" transform="translate(12 -2)"/>${L('M20 40L46 6', 4)}<path d="M10 41H40V46H10Z"/>`,
    lyre: `${L('M13 6Q6 20 13 33Q24 42 35 33Q42 20 35 6', 5)}${L('M11 12H37', 4)}${L('M19 14V34M24 14V36M29 14V34', 2)}`,
    stone: `<path d="M14 8L30 4L42 15L39 30L24 35L9 28L6 16Z"/>${L('M12 40L7 46M24 41V47M36 38L42 44', 3.400)}`,
    five: `${[[24, 13], [11, 21], [37, 21], [16, 37], [32, 37]].map(([x, y]) => `<path transform="translate(${x} ${y})" d="M-6 7V-2Q-6-9 0-9Q6-9 6-2V7H2V0H-2V7Z"/>`).join('')}`,
    cry: `<path d="M8 44V22Q8 6 23 5Q35 5 37 18L30 20V27L37 30V44H27V33H19V44Z"/>${L('M41 12Q46 17 45 24', 3)}<path d="M10 8Q22-3 36 6L33 9Q22 3 13 11Z"/>`,
    square: `${[8, 24, 40].flatMap(x => [8, 24, 40].map(y => x === 24 && y === 24 ? '<path d="M24 14L27 21L34 24L27 27L24 34L21 27L14 24L21 21Z"/>' : `<circle cx="${x}" cy="${y}" r="5.500"/>`)).join('')}`,
    jar: `<path d="M17 3H31V9H29Q41 14 41 26Q40 39 29 45H19Q8 39 7 26Q7 14 19 9H17Z"/>${L('M11 12Q2 13 5 22M37 12Q46 13 43 22', 3)}`,
    // the other lineages
    paw: `<ellipse cx="24" cy="33" rx="12" ry="10"/><ellipse cx="8" cy="22" rx="4.500" ry="6" transform="rotate(-25 8 22)"/><ellipse cx="18" cy="12" rx="5" ry="7"/><ellipse cx="30" cy="12" rx="5" ry="7"/><ellipse cx="40" cy="22" rx="4.500" ry="6" transform="rotate(25 40 22)"/>`,
    claw: `<path d="M9 4Q18 20 7 44Q23 28 19 4ZM22 4Q31 20 20 44Q36 28 32 4ZM35 4Q44 20 33 44Q49 28 45 4Z"/>`,
    arrow: `${L('M8 40L34 14', 4)}<path d="M44 4L40 21L27 8Z"/><path d="M4 34L12 32L16 36L14 44L8 47L9 39L1 40Z"/>`,
    bow: `${L('M12 4Q44 12 40 44', 5)}${L('M12 4L40 44', 1.800)}${L('M8 38L31 17', 3)}<path d="M39 9L36 20L28 12Z"/>`,
    tusk: `<path d="M3 14L16 5Q20 25 46 25Q36 40 21 36Q8 31 3 14Z"/>${L('M2 21L20 9', 2.600)}<path d="M8 27L23 16L25 19L10 30Z" fill="#1C1018"/>`,
    star: `<path d="M24 2L29 18L46 18L32.500 28L37.500 45L24 35L10.500 45L15.500 28L2 18L19 18Z"/>`,
    net: `${L('M4 8Q24 16 44 8M7 20Q24 28 41 20M12 32Q24 39 36 32M4 8L20 44M44 8L28 44M16 11L27 44M32 11L21 44', 2.600)}<circle cx="24" cy="44" r="4"/>`,
    apple: `<path d="M24 14Q14 7 7 16Q2 30 15 43Q20 47 24 43Q28 47 33 43Q46 30 41 16Q34 7 24 14Z"/>${L('M24 13Q23 6 27 2', 3)}<path d="M28 7Q36 0 41 5Q36 11 28 7Z"/>`,
    snow: `${around(6, a => `<g transform="rotate(${a} 24 24)">${L('M24 24V3M18 7L24 13L30 7', 3.400)}</g>`)}`,
    bear: `<circle cx="10" cy="12" r="7"/><circle cx="38" cy="12" r="7"/><path fill-rule="evenodd" d="M24 7Q43 8 42 26Q40 43 24 45Q8 43 6 26Q5 8 24 7ZM15 20A2.500 2.500 0 1 0 15.100 20ZM33 20A2.500 2.500 0 1 0 33.100 20ZM24 27Q17 27 18 32L24 37L30 32Q31 27 24 27Z"/>`,
    feather: `<path d="M42 3Q46 24 30 36L17 38L10 47L6 44L14 34Q10 14 42 3Z"/><path d="M36 11L15 36M32 31L23 27M37 22L28 20" fill="none" stroke="#1C1018" stroke-width="1.800"/>`,
    dawn: `<path d="M11 34A13 13 0 0 1 37 34Z"/>${L('M3 34H45M10 41H38M24 5V14M6 14L12 20M42 14L36 20', 3.600)}`,
    sun: `<circle cx="24" cy="24" r="10"/>${around(8, a => `<path transform="rotate(${a} 24 24)" d="M20.500 11L24 1L27.500 11Z"/>`)}`,
    moon: `<path d="M31 4A21 21 0 1 0 44 33A17 17 0 0 1 31 4Z"/><path transform="translate(38 14)" d="M0-7L2-2L7 0L2 2L0 7L-2 2L-7 0L-2-2Z"/>`,
    tree: `<circle cx="24" cy="13" r="11"/><circle cx="12" cy="22" r="9"/><circle cx="36" cy="22" r="9"/><path d="M20 24H28L29 38L38 46H10L19 38Z"/>`,
    leaf: `<path fill-rule="evenodd" d="M42 5Q46 32 26 38Q18 40 13 36L7 45L3 42L10 32Q4 10 42 5ZM35 12L15 32L17 34L37 14Z"/>`,
    skull: `<path fill-rule="evenodd" d="M24 3Q43 4 42 22Q42 30 35 33V43H13V33Q6 30 6 22Q5 4 24 3ZM16 17A5 5.500 0 1 0 16.100 17ZM32 17A5 5.500 0 1 0 32.100 17ZM24 27L20.500 33H27.500Z"/>`,
    knot: `${L('M5 43Q46 34 38 14Q30 0 18 7Q4 17 43 43', 5.500)}`,
    ring: `<circle cx="24" cy="24" r="17" fill="none" stroke="currentColor" stroke-width="7"/><path d="M24 14A10 10 0 0 1 34 24L30 24A6 6 0 0 0 24 18Z"/>`,
    fist: `<path d="M10 16Q10 11 15 12V8Q19 4 22 8Q26 4 29 8Q34 5 36 10Q42 10 41 17L40 29Q38 37 33 38V46H16V38Q9 33 9 25Z"/><path d="M15 12V21M22 9V20M29 9V20M10 25H26Q29 25 28 21" fill="none" stroke="#1C1018" stroke-width="2"/>`,
    hammer: `<path d="M6 6H36L43 13L36 20H6ZM20 20H27V46H20Z"/>`,
    axe: `<path d="M30 3L35 7L12 46L6 43Z"/><path d="M23 8Q34 0 45 8Q45 24 34 31Q31 22 18 19Z"/>`,
    brick: `<path d="M3 9H22V20H3ZM25 9H45V20H25ZM3 23H12V34H3ZM15 23H33V34H15ZM36 23H45V34H36ZM3 37H22V46H3ZM25 37H45V46H25Z"/>`,
    brick2: `<path d="M16 4H32V14H16ZM9 17H23V27H9ZM26 17H40V27H26ZM3 30H16V40H3ZM19 30H31V40H19ZM34 30H46V40H34Z"/>${L('M3 45H46', 3)}`,
    rampart: `<path d="M4 6H12V12H20V6H28V12H36V6H44V44H30V34Q24 25 18 34V44H4Z"/>`,
    mountain: `<path fill-rule="evenodd" d="M2 43L19 7L28 24L33 17L46 43ZM19 15L14 26L18 23L21 27L24 24Z"/>`,
    wave: `<path d="M2 41Q3 12 25 8Q42 6 44 20Q38 14 31 18Q25 23 31 30Q36 35 46 34V41Z"/>${L('M2 46H46', 3)}`,
    bolt: `<path d="M29 2L9 27H21L16 46L40 19H27Z"/>`,
    quake: `<path d="M2 22H17L22 30L18 36L26 46L30 36L25 29L30 22H46V30L36 46H12L2 32Z"/>${L('M24 3V14M11 7L15 15M37 7L33 15', 3.400)}`,
    cup: `<path d="M7 5H41Q41 26 28 29V38Q36 39 37 45H11Q12 39 20 38V29Q7 26 7 5Z"/>${L('M7 10Q0 11 3 18Q6 23 12 23M41 10Q48 11 45 18Q42 23 36 23', 3)}`,
    cloud: `<path d="M12 33Q2 32 3 23Q5 15 13 16Q16 5 27 7Q36 9 36 18Q46 18 45 26Q44 33 36 33Z"/>${L('M14 39L11 45M25 39L22 45M36 39L33 45', 3)}`,
    flame: `<path fill-rule="evenodd" d="M25 2Q28 13 36 20Q43 28 39 37Q34 46 24 46Q13 46 9 36Q6 26 15 17Q16 23 20 24Q17 12 25 2ZM25 26Q18 33 19 38Q21 42 25 42Q31 41 31 36Q30 31 25 26Z"/>`,
    wing: `<path d="M4 6Q18 14 45 10Q41 19 32 20Q39 21 41 24Q35 30 26 28Q32 31 32 34Q25 38 17 34Q22 38 21 42Q6 40 4 6Z"/>`,
    sword: `<g transform="rotate(45 24 24)"><path d="M24-6L28.500 1V31H19.500V1ZM11 31H37V36H11ZM21.500 36H26.500V47H21.500Z"/><circle cx="24" cy="50" r="4"/></g>`,
    hide: `<path d="M24 2L30 8L43 5L42 13L34 18V29L43 35L41 43L30 39L24 47L18 39L7 43L5 35L14 29V18L6 13L5 5L18 8Z"/>`,
    hand: `<path d="M12 25V10Q15 6 18 10V20V6Q21 2 24 6V20V7Q27 3 30 7V22V12Q33 8 36 12V32Q35 46 23 46Q14 45 9 35L4 26Q6 21 12 27Z"/>`,
    heart: `<path d="M24 45Q3 28 4 16Q6 4 16 5Q22 6 24 13Q26 6 32 5Q42 4 44 16Q45 28 24 45Z"/>`,
    mask: `<path fill-rule="evenodd" d="M6 6Q24 14 42 6Q46 31 24 46Q2 31 6 6ZM12 20Q17 15 21 22Q16 25 12 20ZM36 20Q31 15 27 22Q32 25 36 20ZM15 32Q24 39 33 32Q24 34 15 32Z"/>`,
    coin: `<path fill-rule="evenodd" d="M18 4A14 14 0 1 0 18.100 4ZM18 9L21 15L27 16L22.500 20.500L24 27L18 23.500L12 27L13.500 20.500L9 16L15 15Z"/><path d="M34 17A15 15 0 1 1 16 36Q32 36 34 17Z"/>`,
    horn: `<path d="M3 30Q26 36 32 4L43 12Q42 44 9 41Q3 38 3 30Z"/>${L('M14 34L16 41M25 27L32 35', 2.400)}${L('M39 4L45 1M45 9L48 8', 2.600)}`,
    scroll: `<path fill-rule="evenodd" d="M9 4H39Q44 6 40 11H37V37H42Q42 45 36 45H8Q3 42 7 37H11V11H8Q4 7 9 4ZM16 14V17.500H32V14ZM16 21V24.500H32V21ZM16 28V31.500H27V28Z"/>`,
    hourglass: `<path d="M8 3H40V8H37Q36 19 27 24Q36 29 37 40H40V45H8V40H11Q12 29 21 24Q12 19 11 8H8Z"/><path d="M17 11H31Q29 17 24 20Q19 17 17 11ZM24 29Q30 33 31 39H17Q18 33 24 29Z" fill="#1C1018"/>`,
    boat: `<path d="M1 21Q5 35 12 35H36Q43 35 47 17Q42 25 38 27H10Q5 27 1 21Z"/><path d="M22 3H25V25H22ZM27 6Q39 13 37 23H27Z"/>${L('M6 42Q12 38 18 42T30 42T42 42', 3)}`,
    egg: `<path fill-rule="evenodd" d="M24 2Q41 14 40 30Q38 46 24 46Q10 46 8 30Q7 14 24 2ZM12 27L18 23L23 29L29 22L36 28L36 24L29 18L23 25L18 19L12 23Z"/>`,
    crown: `<path d="M4 12L14 23L24 5L34 23L44 12L40 37H8ZM8 40H40V45H8Z"/>`,
    ouro: `${L('M33 10A17 17 0 1 0 41 25', 6.500)}<path d="M25 3L42 6L38 19L28 16Z"/><path d="M44 22L41 34L36 24Z"/>`,
    adze: `${L('M12 45Q18 28 20 10', 5)}<path d="M15 4Q32 1 43 12L40 25L34 17Q25 12 15 13Z"/>`,
    neck: `${L('M10 44Q9 30 21 26Q33 22 29 12', 7)}<path d="M22 4L28 5L31 1L35 6L46 11Q46 17 38 17L25 16Z"/>`,
    twins: `${L('M20 45Q20 32 13 27Q7 21 12 14M28 45Q28 32 35 27Q41 21 36 14', 6)}<path d="M18 5L14 17L1 15Q1 10 8 8ZM30 5L34 17L47 15Q47 10 40 8Z"/>`,
    rope: `<circle cx="21" cy="19" r="13.500" fill="none" stroke="currentColor" stroke-width="7"/>${L('M29 31L43 45', 7)}<path d="M8 13L14 17M14 5L17 11M26 5L24 12M34 14L28 17M33 26L27 23M22 36L22 29M10 30L15 25M31 38L37 33M37 44L43 39" stroke="#1C1018" stroke-width="2" fill="none"/>`,
    scales: `<path d="M22 4H26V40H34V45H14V40H22Z"/>${L('M6 11H42M9 12L4 27M9 12L15 27M39 12L33 27M39 12L44 27', 2.600)}<path d="M1 27H18Q16 35 9.500 35Q3 35 1 27ZM30 27H47Q45 35 38.500 35Q32 35 30 27Z"/>`,
    wheel: `<circle cx="24" cy="24" r="18" fill="none" stroke="currentColor" stroke-width="5"/><circle cx="24" cy="24" r="5.500"/>${around(8, a => `<path transform="rotate(${a} 24 24)" d="M22.500 7H25.500V22H22.500Z"/>`)}`,
  };
  /* A medal: crowned with rays when owned, plain disc otherwise. */
  function medal(icon, rank, state) {
    const t = state === 'shut' ? 0 : TIER[rank], m = METALS[t], k = state === 'own', big = rank === 7;
    const ink = state === 'shut' ? '#A89CA8' : k ? '#FFF3CF' : m[1];
    return `<svg viewBox="-50 -50 100 100" aria-hidden="true"><circle class="halo" r="47"/>${k ? around(big ? 16 : 12, a => `<path transform="rotate(${a})" d="M-6-40L0-${big ? 56 : 52}L6-40Z" fill="url(#mfl-m${t})" stroke="#1C1018"/>`) : ''}
    <circle r="44" fill="#1C1018"/><circle r="42" fill="url(#mfl-m${t})"/><circle r="33" fill="#1C1018"/><circle r="31.500" fill="${k ? '#B4371A' : m[3]}"/>${k ? '<circle r="31.500" fill="url(#mfl-lit)"/>' : ''}
    <g transform="translate(-22 -24) scale(.92)" fill="${ink}" color="${ink}">${ICONS[icon]}</g>
    <path d="M-15 32H15L20 40L15 48H-15L-20 40Z" fill="#1C1018" stroke="${m[1]}" stroke-width="2"/><text y="45" text-anchor="middle" font-family="Alegreya Sans,sans-serif" font-weight="800" font-size="14" fill="#fff">${CardFace.NUMERALS[rank]}</text><circle class="pick" r="49"/></svg>`;
  }
  const grad = (id, a, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x2="${x2}" y2="${y2}">${a.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;
  const DEFS = Object.entries(METALS).map(([k, m]) => grad('mfl-m' + k, [[0, m[2]], [.2, m[1]], [.42, m[0]], [.62, m[2]], [.78, m[1]], [1, m[0]]], 1, 1)).join('') +
    '<radialGradient id="mfl-lit" cy=".4"><stop offset="0" stop-color="#FF9A4A"/><stop offset="1" stop-color="#FF9A4A" stop-opacity="0"/></radialGradient>';
  const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const curve = (a, b, bend = .5) => { const m = a[1] + (b[1] - a[1]) * bend; return [a, [a[0], m], [b[0], m], b]; };
  const point = ([a, b, c, d], t) => { const u = 1 - t; return [0, 1].map(i => u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i]); };
  const svgPath = ([a, b, c, d]) => `M${a}C${b} ${c} ${d}`;
  /* Paint the tree. limbs: { c: curve, w: [from, to], live } ; tufts: { at, state } ; k: scale of the leaves. */
  function paintTree(g, W, H, sky, limbs, tufts, ground, k) {
    const [dark, mid, light] = sky.bark;
    g.clearRect(0, 0, W, H); g.lineCap = g.lineJoin = 'round';
    const twigs = [];
    limbs.forEach((l, i) => { const r = seeded(97 + i * 31); if (l.trunk) return; for (let j = 0; j < 4; j++) { const t = .2 + j * .2 + r() * .1, p = point(l.c, t), side = r() < .5 ? -1 : 1, len = (34 + r() * 46) * k, up = -.35 - r() * .8; const q = [p[0] + side * len, p[1] + up * len]; twigs.push({ c: [p, [p[0] + side * len * .4, p[1] - 2], [q[0] - side * 6, q[1] + 10], q], w: [6 * k, 1.5 * k], live: l.live }); } });
    const strand = (c, w, off, col, wide) => { let o; for (let i = 0; i <= 26; i++) { const t = i / 26, p = point(c, t), s = w[0] + (w[1] - w[0]) * t, q = [p[0] + off * s, p[1]]; if (o) { g.strokeStyle = col; g.lineWidth = Math.max(.7, wide * s); g.beginPath(); g.moveTo(...o); g.lineTo(...q); g.stroke(); } o = q; } };
    // roots first, so that the trunk stands on them
    const [cx, gy] = ground, b = limbs.find(l => l.trunk).w[0];
    for (const [dx, dy, s] of [[-2.500, .1, .36], [2.600, .05, .34], [-1.600, .42, .4], [1.750, .4, .42]]) { const c = [[cx + Math.sign(dx) * b * .16, gy - b * .75], [cx + dx * b * .3, gy - b * .2], [cx + dx * b * .55, gy + dy * b - b * .1], [cx + dx * b, gy + dy * b + b * .12]], w = [b * s * 1.300, 5]; strand(c, w.map(v => v + 5 * k), 0, '#0E090D', 1); strand(c, w, 0, dark, 1); strand(c, w, -.1, mid, .7); strand(c, w, -.28, light, .1); }
    const all = [...twigs, ...limbs];
    for (const l of all) strand(l.c, l.w.map(v => v + 5 * k), 0, '#0E090D', 1);
    for (const l of all) strand(l.c, l.w, 0, dark, 1);
    for (const l of all) strand(l.c, l.w, -.08, mid, .72);
    // bark: long grooves and a lit side
    limbs.forEach((l, i) => { const r = seeded(7 + i * 13); for (let j = 0; j < 7; j++) { g.globalAlpha = j % 2 ? 1 : .5; strand(l.c, l.w, -.36 + j * .12 + r() * .05, j % 2 ? dark : light, .035 + r() * .03); } g.globalAlpha = .8; strand(l.c, l.w, -.35, light, .09); g.globalAlpha = 1; });
    g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.ellipse(cx, gy + b * .66, b * .66, b * .34, 0, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over';   // the foot of the trunk goes into the ground
    // leaves: a full tuft where a skill is taken, buds where one can be
    const leaf = (x, y, a, s, c) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); g.ellipse(0, 0, sky.size[0] * .5 * s, sky.size[1] * .5 * s, 0, 0, 7); g.fill(); g.restore(); };
    const tuft = ([x, y], n, rx, ry, r) => { for (let i = 0; i < n; i++) { const a = r() * 6.283, q = Math.sqrt(r()), px = x + Math.cos(a) * q * rx, py = y + Math.sin(a) * q * ry, up = (y - py) / ry * .5 + .5, sh = Math.min(3, Math.max(0, Math.floor(i / n * 2.200 + up * 1.900 - .4 + r() * .8 - .4))); leaf(px, py, a + r() * 1.600 - .8, (1.050 + r() * .7) * k, sky.leaf[sh]); if (sky.fruit && i % 23 === 11) { g.fillStyle = '#0E090D'; g.beginPath(); g.arc(px, py, 5.200 * k, 0, 7); g.fill(); g.fillStyle = sky.fruit; g.beginPath(); g.arc(px, py, 4.200 * k, 0, 7); g.fill(); g.fillStyle = '#fff9'; g.beginPath(); g.arc(px - 1.300 * k, py - 1.400 * k, 1.200 * k, 0, 7); g.fill(); } } };
    twigs.forEach((t, i) => { const r = seeded(301 + i * 17); if (t.live) tuft(t.c[3], 46, 34 * k, 23 * k, r); else for (let j = 0; j < 13; j++) leaf(t.c[3][0] + (r() - .5) * 38 * k, t.c[3][1] + (r() - .5) * 26 * k, r() * 6, .85 * k, sky.leaf[j % 5 ? 0 : 1]); });
    tufts.forEach((t, i) => { const r = seeded(701 + i * 29); if (t.state === 'own') tuft(t.at, 210, 92 * k, 60 * k, r); else if (t.state === 'open') tuft(t.at, 34, 58 * k, 44 * k, r); });
  }
  /* The metals of the medals, once for the whole page. */
  function init() { if (document.getElementById('mfl-defs')) return; const d = document.createElement('div'); d.innerHTML = `<svg id="mfl-defs" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${DEFS}</defs></svg>`; document.body.appendChild(d.firstChild); }
  return { SKIES, medal, curve, svgPath, paintTree, init };
})();
