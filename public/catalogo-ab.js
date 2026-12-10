// Tabela interna Allen-Bradley / Rockwell (offline).
// FAMILIAS: pelo prefixo do catálogo (parte antes do 1º hífen). ITENS: descrição de itens comuns.
// Montada manualmente — confira no cadastro (link "Ver na Rockwell"). A planilha importada tem prioridade.
const CatalogoAB = (() => {
  const FAMILIAS = {
    '1756': 'ControlLogix', '1768': 'CompactLogix L4x', '1769': 'CompactLogix / Compact I/O', '5069': 'Compact 5000 (CompactLogix 5380/5480)',
    '5094': 'FLEX 5000 I/O', '1794': 'FLEX I/O', '1797': 'FLEX Ex I/O', '1734': 'POINT I/O', '1738': 'ArmorPOINT I/O',
    '1732': 'ArmorBlock I/O', '1732E': 'ArmorBlock EtherNet/IP I/O', '5032': 'ArmorBlock 5000 / IO-Link', '1715': 'Redundant I/O',
    '1747': 'SLC 500', '1746': 'SLC 500 I/O', '1771': 'PLC-5 I/O', '1785': 'PLC-5', '1761': 'MicroLogix 1000', '1762': 'MicroLogix (expansão I/O)',
    '1763': 'MicroLogix 1100', '1764': 'MicroLogix 1500', '1766': 'MicroLogix 1400', '2080': 'Micro800', '2085': 'Micro800 (expansão I/O)',
    '2711P': 'PanelView Plus', '2711R': 'PanelView 800', '2711C': 'PanelView Component', '2711': 'PanelView', '6189V': 'Computador industrial', '6181P': 'Computador industrial',
    '6200P': 'Monitor/PC industrial', '6300P': 'Monitor industrial', '1783': 'Stratix (switch Ethernet industrial)', '9300': 'Stratix (roteador/firewall)', '1585J': 'Cabo/conector Ethernet industrial',
    '1585D': 'Cabo/conector Ethernet industrial', '1585': 'Cabos Ethernet industrial', '889D': 'Cabo DC micro (M12)', '889': 'Cabo/conector de sensor', '1606': 'Fonte de alimentação',
    '1492': 'Bornes / proteção (IEC)', '1489': 'Disjuntor miniatura', '1494': 'Seccionadora', '194E': 'Chave seccionadora de carga', '100': 'Contator IEC', '100S': 'Contator de segurança',
    '104': 'Contator reversor', '109': 'Partida direta (contator + proteção)', '140M': 'Disjuntor-motor (MPCB)', '140MT': 'Disjuntor-motor (MPCB)', '140G': 'Disjuntor em caixa moldada', '140U': 'Disjuntor em caixa moldada',
    '193': 'Relé de sobrecarga eletrônico (E1/E3)', '592': 'Relé de sobrecarga', '509': 'Partida NEMA', '700': 'Relé de controle / interface', '700S': 'Relé de controle de segurança', '700HK': 'Relé de interface',
    '150': 'Soft starter SMC', '800F': 'Botoeira / sinaleiro 22 mm', '800T': 'Botoeira / sinaleiro 30 mm', '800H': 'Botoeira 30 mm (NEMA 4X)', '855T': 'Coluna luminosa', '856T': 'Coluna luminosa',
    '440R': 'Relé de segurança Guardmaster', '440G': 'Chave de intertravamento de segurança', '440K': 'Chave de segurança tipo lingueta', '440N': 'Sensor de segurança sem contato', '440L': 'Cortina de luz de segurança',
    '440J': 'Chave de segurança por cabo', '440E': 'Chave de segurança por cabo', '450L': 'Cortina de luz de segurança', '445L': 'Cortina de luz de segurança', '42': 'Sensor fotoelétrico', '42JT': 'Sensor fotoelétrico', '42EF': 'Sensor fotoelétrico',
    '871TM': 'Sensor indutivo', '871': 'Sensor indutivo', '872C': 'Sensor indutivo', '875': 'Sensor capacitivo', '20F': 'PowerFlex 753', '20G': 'PowerFlex 755', '21G': 'PowerFlex 755 (cabinet)',
    '20-750': 'Opcional PowerFlex 750', '20-HIM': 'IHM de inversor PowerFlex', '20-COMM': 'Adaptador de comunicação PowerFlex', '20B': 'PowerFlex 700', '20D': 'PowerFlex 700S', '20A': 'PowerFlex 70',
    '25A': 'PowerFlex 523', '25B': 'PowerFlex 525', '25C': 'PowerFlex 527', '25': 'Opcional PowerFlex 520', '22A': 'PowerFlex 4', '22B': 'PowerFlex 40', '22C': 'PowerFlex 400', '22D': 'PowerFlex 40P', '22F': 'PowerFlex 4M',
    '2198': 'Kinetix 5x00 (servo)', '2097': 'Kinetix 300/350 (servo)', '2094': 'Kinetix 6000/6500 (servo)', '2093': 'Kinetix 2000 (servo)', '2090': 'Cabo de servo Kinetix', '2097V': 'Kinetix (servo)',
    '280E': 'ArmorStart', '281E': 'ArmorStart', '284E': 'ArmorStart com inversor', '1203': 'Módulo de comunicação de inversor', '1788': 'Módulo de comunicação / rede', '1784': 'Placa / adaptador de comunicação',
    '9324': 'Software Rockwell (RSLogix/Studio 5000)', '9701': 'Software FactoryTalk', '9528': 'Software FactoryTalk',
  };

  const ITENS = {
    // ControlLogix — chassis, fontes, controladores
    '1756-A4': 'ControlLogix Chassis 4 slots', '1756-A7': 'ControlLogix Chassis 7 slots', '1756-A10': 'ControlLogix Chassis 10 slots',
    '1756-A13': 'ControlLogix Chassis 13 slots', '1756-A17': 'ControlLogix Chassis 17 slots', '1756-N2': 'ControlLogix Slot Filler (tampa de slot vazio)',
    '1756-PA72': 'ControlLogix Fonte 85-265 VCA', '1756-PB72': 'ControlLogix Fonte 24 VCC', '1756-PA75': 'ControlLogix Fonte 85-265 VCA', '1756-PB75': 'ControlLogix Fonte 24 VCC',
    '1756-L71': 'ControlLogix 5570 Controlador 2 MB', '1756-L72': 'ControlLogix 5570 Controlador 4 MB', '1756-L73': 'ControlLogix 5570 Controlador 8 MB',
    '1756-L74': 'ControlLogix 5570 Controlador 16 MB', '1756-L75': 'ControlLogix 5570 Controlador 32 MB',
    '1756-L72S': 'GuardLogix 5570 Controlador de segurança 4 MB', '1756-L73S': 'GuardLogix 5570 Controlador de segurança 8 MB', '1756-L7SP': 'GuardLogix 5570 Safety Partner',
    '1756-L81E': 'ControlLogix 5580 Controlador 3 MB', '1756-L82E': 'ControlLogix 5580 Controlador 5 MB', '1756-L83E': 'ControlLogix 5580 Controlador 10 MB',
    '1756-L84E': 'ControlLogix 5580 Controlador 20 MB', '1756-L85E': 'ControlLogix 5580 Controlador 40 MB',
    '1756-L81ES': 'GuardLogix 5580 Controlador de segurança 3 MB', '1756-L82ES': 'GuardLogix 5580 Controlador de segurança 5 MB',
    '1756-L83ES': 'GuardLogix 5580 Controlador de segurança 10 MB', '1756-L84ES': 'GuardLogix 5580 Controlador de segurança 20 MB', '1756-L8SP': 'GuardLogix 5580 Safety Partner',
    // ControlLogix — comunicação
    '1756-ENBT': 'ControlLogix Módulo EtherNet/IP 10/100', '1756-EN2T': 'ControlLogix Módulo EtherNet/IP', '1756-EN2TR': 'ControlLogix Módulo EtherNet/IP 2 portas (DLR)',
    '1756-EN3TR': 'ControlLogix Módulo EtherNet/IP 2 portas (DLR)', '1756-EN4TR': 'ControlLogix Módulo EtherNet/IP 2 portas (DLR) 1 Gb', '1756-EN2F': 'ControlLogix Módulo EtherNet/IP fibra',
    '1756-CN2R': 'ControlLogix Módulo ControlNet redundante', '1756-CNB': 'ControlLogix Módulo ControlNet', '1756-DNB': 'ControlLogix Scanner DeviceNet', '1756-RM2': 'ControlLogix Módulo de redundância',
    // ControlLogix — I/O
    '1756-IB16': 'ControlLogix 16 entradas digitais 10-31 VCC', '1756-IB32': 'ControlLogix 32 entradas digitais 10-31 VCC', '1756-IB16D': 'ControlLogix 16 entradas digitais 24 VCC com diagnóstico',
    '1756-OB16E': 'ControlLogix 16 saídas digitais 10-31 VCC protegidas', '1756-OB32': 'ControlLogix 32 saídas digitais 10-31 VCC', '1756-OB16D': 'ControlLogix 16 saídas digitais 24 VCC com diagnóstico',
    '1756-OB8': 'ControlLogix 8 saídas digitais 10-30 VCC', '1756-IA16': 'ControlLogix 16 entradas digitais 79-132 VCA', '1756-OA16': 'ControlLogix 16 saídas digitais 74-265 VCA',
    '1756-OW16I': 'ControlLogix 16 saídas a relé isoladas', '1756-IF8': 'ControlLogix 8 entradas analógicas', '1756-IF16': 'ControlLogix 16 entradas analógicas',
    '1756-IF8I': 'ControlLogix 8 entradas analógicas isoladas', '1756-IF6I': 'ControlLogix 6 entradas analógicas isoladas', '1756-OF8': 'ControlLogix 8 saídas analógicas',
    '1756-OF8I': 'ControlLogix 8 saídas analógicas isoladas', '1756-OF6CI': 'ControlLogix 6 saídas analógicas de corrente isoladas', '1756-IR6I': 'ControlLogix 6 entradas RTD isoladas',
    '1756-IT6I': 'ControlLogix 6 entradas termopar isoladas', '1756-HSC': 'ControlLogix Contador rápido',
    '1756-TBCH': 'ControlLogix Borne removível 36 pinos (cage clamp)', '1756-TBNH': 'ControlLogix Borne removível 20 pinos (parafuso)', '1756-TBS6H': 'ControlLogix Borne removível 20 pinos (mola)',
    // POINT I/O
    '1734-AENT': 'POINT I/O Adaptador EtherNet/IP', '1734-AENTR': 'POINT I/O Adaptador EtherNet/IP 2 portas (DLR)', '1734-ACNR': 'POINT I/O Adaptador ControlNet redundante',
    '1734-ADN': 'POINT I/O Adaptador DeviceNet', '1734-IB4': 'POINT I/O 4 entradas digitais 24 VCC', '1734-IB8': 'POINT I/O 8 entradas digitais 24 VCC',
    '1734-OB4E': 'POINT I/O 4 saídas digitais 24 VCC protegidas', '1734-OB8E': 'POINT I/O 8 saídas digitais 24 VCC protegidas', '1734-OB8': 'POINT I/O 8 saídas digitais 24 VCC',
    '1734-IE2C': 'POINT I/O 2 entradas analógicas de corrente', '1734-IE4C': 'POINT I/O 4 entradas analógicas de corrente', '1734-IE2V': 'POINT I/O 2 entradas analógicas de tensão',
    '1734-OE2C': 'POINT I/O 2 saídas analógicas de corrente', '1734-OE4C': 'POINT I/O 4 saídas analógicas de corrente', '1734-OE2V': 'POINT I/O 2 saídas analógicas de tensão',
    '1734-IR2': 'POINT I/O 2 entradas RTD', '1734-IT2I': 'POINT I/O 2 entradas termopar isoladas', '1734-OW4': 'POINT I/O 4 saídas a relé',
    '1734-IA4': 'POINT I/O 4 entradas digitais 120 VCA', '1734-OA4': 'POINT I/O 4 saídas digitais 120/220 VCA', '1734-IB8S': 'POINT Guard I/O 8 entradas de segurança',
    '1734-OB8S': 'POINT Guard I/O 8 saídas de segurança', '1734-FPD': 'POINT I/O Distribuidor de potencial', '1734-EP24DC': 'POINT I/O Fonte de expansão 24 VCC',
    '1734-TB': 'POINT I/O Base de terminais (parafuso)', '1734-TBS': 'POINT I/O Base de terminais (mola)', '1734-MB': 'POINT I/O Base de montagem', '1734-VHSC24': 'POINT I/O Contador rápido 24 VCC',
    // CompactLogix / Compact I/O
    '1769-L30ER': 'CompactLogix 5370 L3 Controlador 1 MB', '1769-L33ER': 'CompactLogix 5370 L3 Controlador 2 MB', '1769-L33ERM': 'CompactLogix 5370 L3 Controlador 2 MB (motion)',
    '1769-L36ERM': 'CompactLogix 5370 L3 Controlador 3 MB (motion)', '1769-L24ER-QB1B': 'CompactLogix 5370 L2 Controlador com 16 E / 16 S', '1769-L16ER-BB1B': 'CompactLogix 5370 L1 Controlador com 16 E / 16 S',
    '1769-IQ16': 'Compact I/O 16 entradas digitais 24 VCC', '1769-IQ32': 'Compact I/O 32 entradas digitais 24 VCC', '1769-OB16': 'Compact I/O 16 saídas digitais 24 VCC',
    '1769-OB32': 'Compact I/O 32 saídas digitais 24 VCC', '1769-OW8': 'Compact I/O 8 saídas a relé', '1769-OW16': 'Compact I/O 16 saídas a relé',
    '1769-IF4': 'Compact I/O 4 entradas analógicas', '1769-IF8': 'Compact I/O 8 entradas analógicas', '1769-OF2': 'Compact I/O 2 saídas analógicas',
    '1769-OF8C': 'Compact I/O 8 saídas analógicas de corrente', '1769-OF8V': 'Compact I/O 8 saídas analógicas de tensão', '1769-IR6': 'Compact I/O 6 entradas RTD',
    '1769-IT6': 'Compact I/O 6 entradas termopar', '1769-ECR': 'Compact I/O Terminador direito', '1769-ECL': 'Compact I/O Terminador esquerdo',
    '1769-PA2': 'Compact I/O Fonte 120/240 VCA', '1769-PB2': 'Compact I/O Fonte 24 VCC', '1769-PA4': 'Compact I/O Fonte 120/240 VCA', '1769-PB4': 'Compact I/O Fonte 24 VCC',
    '1769-AENTR': 'Compact I/O Adaptador EtherNet/IP',
    '5069-L306ER': 'CompactLogix 5380 Controlador 0,6 MB', '5069-L310ER': 'CompactLogix 5380 Controlador 1 MB', '5069-L320ER': 'CompactLogix 5380 Controlador 2 MB',
    '5069-L330ER': 'CompactLogix 5380 Controlador 3 MB', '5069-L340ER': 'CompactLogix 5380 Controlador 4 MB', '5069-AENTR': 'Compact 5000 I/O Adaptador EtherNet/IP',
    '5069-IB16': 'Compact 5000 I/O 16 entradas digitais 24 VCC', '5069-OB16': 'Compact 5000 I/O 16 saídas digitais 24 VCC', '5069-IF8': 'Compact 5000 I/O 8 entradas analógicas',
    '5069-OF4': 'Compact 5000 I/O 4 saídas analógicas',
    // Micro800 / MicroLogix
    '2080-LC20-20QWB': 'Micro820 Controlador 20 pontos', '2080-LC30-24QWB': 'Micro830 Controlador 24 pontos', '2080-LC50-24QWB': 'Micro850 Controlador 24 pontos',
    '2080-LC50-48QWB': 'Micro850 Controlador 48 pontos', '1763-L16BWA': 'MicroLogix 1100 Controlador 16 pontos', '1763-L16AWA': 'MicroLogix 1100 Controlador 16 pontos',
    '1763-L16BBB': 'MicroLogix 1100 Controlador 16 pontos', '1766-L32BWA': 'MicroLogix 1400 Controlador 32 pontos', '1766-L32AWA': 'MicroLogix 1400 Controlador 32 pontos',
    '1766-L32BXB': 'MicroLogix 1400 Controlador 32 pontos',
    // Stratix
    '1783-US5T': 'Stratix 2000 Switch não gerenciável 5 portas', '1783-US8T': 'Stratix 2000 Switch não gerenciável 8 portas', '1783-US16T': 'Stratix 2000 Switch não gerenciável 16 portas',
    '1783-ETAP': 'EtherNet/IP Tap (DLR)', '1783-BMS10CGL': 'Stratix 5700 Switch gerenciável 10 portas', '1783-BMS06SGL': 'Stratix 5700 Switch gerenciável 6 portas',
    '1783-BMS20CGL': 'Stratix 5700 Switch gerenciável 20 portas',
    // PanelView
    '2711P-T7C22D9P': 'PanelView Plus 7 Performance 6,5" touch 24 VCC', '2711P-T10C22D9P': 'PanelView Plus 7 Performance 10,4" touch 24 VCC',
    '2711P-T12W22D9P': 'PanelView Plus 7 Performance 12,1" wide touch 24 VCC', '2711P-T15C22D9P': 'PanelView Plus 7 Performance 15" touch 24 VCC',
    '2711P-T7C21D8S': 'PanelView Plus 6 700 touch 24 VCC', '2711P-T10C21D8S': 'PanelView Plus 6 1000 touch 24 VCC',
    '2711R-T4T': 'PanelView 800 4" touch', '2711R-T7T': 'PanelView 800 7" touch', '2711R-T10T': 'PanelView 800 10" touch',
    // Inversores — opcionais
    '25-COMM-E2P': 'PowerFlex 520 Adaptador EtherNet/IP 2 portas', '20-750-ENETR': 'PowerFlex 750 Opcional EtherNet/IP 2 portas', '20-HIM-A6': 'PowerFlex IHM (HIM) LCD',
  };

  const prefixo = cat => {
    const c = String(cat || '').toUpperCase();
    if (/^2[01][FG]\d/.test(c)) return c.slice(0, 3);
    const p = c.split('-')[0];
    if (c.startsWith('20-750')) return '20-750';
    if (c.startsWith('20-HIM')) return '20-HIM';
    if (c.startsWith('20-COMM')) return '20-COMM';
    return p;
  };
  function familia(cat) {
    let p = prefixo(cat);
    while (p.length >= 2) { if (FAMILIAS[p]) return FAMILIAS[p]; p = p.slice(0, -1); }
    return '';
  }
  // { descricao, familia, fabricante, fonte } ou null
  function sugerir(cat) {
    const c = String(cat || '').toUpperCase().trim();
    if (!c) return null;
    const fam = familia(c);
    if (ITENS[c]) return { descricao: ITENS[c], familia: fam, fabricante: 'Allen-Bradley', fonte: 'tabela interna' };
    if (fam) return { descricao: fam + ' ' + c, familia: fam, fabricante: 'Allen-Bradley', fonte: 'família pelo prefixo' };
    return null;
  }
  return { sugerir, familia, conhece: c => !!ITENS[String(c).toUpperCase()] };
})();
if (typeof module !== 'undefined') module.exports = CatalogoAB;
