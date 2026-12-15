// Données fictives : clubs, villes, noms, postes, formations.
// Aucun club, joueur ou compétition réel.

export const DIVISIONS = [
  { id: 0, name: 'Ligue Élite', short: 'L1', tv: 14e6, tvBonus: 9e6, sponsor: [6e6, 16e6], ticket: 34, cap: [22000, 58000], wageCap: [180e3, 420e3], ffpLoss: 9e6, rep: [70, 84] },
  { id: 1, name: 'Ligue Pro', short: 'L2', tv: 4.5e6, tvBonus: 2.5e6, sponsor: [1.4e6, 3.6e6], ticket: 21, cap: [9000, 24000], wageCap: [60e3, 140e3], ffpLoss: 3e6, rep: [55, 68] },
  { id: 2, name: 'National Pro', short: 'N1', tv: 1.1e6, tvBonus: 0.6e6, sponsor: [0.45e6, 1.1e6], ticket: 14, cap: [3500, 11000], wageCap: [22e3, 55e3], ffpLoss: 1e6, rep: [40, 54] },
];

export const TEAMS_PER_DIV = 12;
export const PROMO = 2; // promus / relégués par division

const CITIES = [
  'Port-Aubrac', 'Valmont', 'Saint-Ardent', 'Brennac', 'Lormes', 'Hautval', 'Castelroc', 'Mirande',
  'Belcourt', 'Durance', 'Kervalec', 'Roche-Noire', 'Vauclair', 'Montferrand-les-Pins', 'Arvel', 'Sablons',
  'Grandpré', 'Lisseuil', 'Marlenne', 'Corbières-Hautes', 'Aubel', 'Talmont', 'Pontvieux', 'Escaut-Ville',
  'Rivedale', 'Morvan', 'Clairfont', 'Ostrel', 'Ventadour', 'Belle-Rive', 'Sauvelade', 'Ternay',
  'Aiguebelle', 'Fontenoy-sur-Lys', 'Quimerch', 'Val-d\'Ombre',
];
const PREFIX = ['FC', 'AS', 'Stade', 'Racing', 'Olympique', 'US', 'SC', 'Union', 'AC', 'Sporting', 'CS', 'Athletic'];
const COLORS = [
  ['#e11d48', '#ffffff'], ['#2563eb', '#ffffff'], ['#16a34a', '#ffffff'], ['#f59e0b', '#111827'],
  ['#7c3aed', '#ffffff'], ['#0f172a', '#facc15'], ['#dc2626', '#111827'], ['#0891b2', '#ffffff'],
  ['#ea580c', '#ffffff'], ['#1e3a8a', '#f87171'], ['#065f46', '#fde68a'], ['#be185d', '#ffffff'],
  ['#4b5563', '#f97316'], ['#0ea5e9', '#0f172a'], ['#a16207', '#ffffff'], ['#991b1b', '#fef3c7'],
  ['#111827', '#ffffff'], ['#ffffff', '#1d4ed8'], ['#ffffff', '#dc2626'], ['#facc15', '#1e3a8a'],
];

export function clubNames() {
  return CITIES.map((c, i) => {
    const p = PREFIX[(i * 7) % PREFIX.length];
    const name = p === 'Athletic' ? `${c} Athletic` : `${p} ${c}`;
    const short = c.replace(/[^A-Za-zÀ-ÿ]/g, '').slice(0, 3).toUpperCase();
    return { name, city: c, short, colors: COLORS[i % COLORS.length] };
  });
}

// Pools de noms par région
export const NAME_POOLS = {
  FRA: {
    nat: ['FRA', 'FRA', 'FRA', 'BEL', 'SUI'],
    fn: ['Lucas', 'Hugo', 'Théo', 'Maxime', 'Nathan', 'Enzo', 'Louis', 'Jules', 'Clément', 'Antoine', 'Bastien', 'Romain', 'Yanis', 'Kylian', 'Mathis', 'Tom', 'Raphaël', 'Adrien', 'Florian', 'Quentin', 'Loïc', 'Corentin', 'Valentin', 'Gaëtan', 'Noah'],
    ln: ['Martin', 'Bernard', 'Dubois', 'Lefèvre', 'Moreau', 'Laurent', 'Garnier', 'Roux', 'Fournier', 'Girard', 'Bonnet', 'Mercier', 'Blanc', 'Guérin', 'Muller', 'Faure', 'Chevalier', 'Gauthier', 'Perrin', 'Rolland', 'Lemaire', 'Carpentier', 'Marchal', 'Brunet', 'Picard', 'Delorme', 'Vasseur', 'Tessier', 'Hamon', 'Leclerc'],
  },
  LUSO: {
    nat: ['BRA', 'BRA', 'POR', 'POR', 'CPV'],
    fn: ['Gabriel', 'Rafael', 'Thiago', 'João', 'Pedro', 'Diogo', 'Vitor', 'Caio', 'Matheus', 'Rodrigo', 'Bruno', 'Felipe', 'Tiago', 'André', 'Leandro', 'Wesley', 'Gonçalo', 'Nuno'],
    ln: ['Silva', 'Santos', 'Oliveira', 'Souza', 'Pereira', 'Costa', 'Almeida', 'Ferreira', 'Carvalho', 'Ribeiro', 'Gomes', 'Martins', 'Rocha', 'Teixeira', 'Barbosa', 'Moura', 'Cardoso', 'Pinto', 'Nunes', 'Mendes'],
  },
  HISP: {
    nat: ['ESP', 'ESP', 'ARG', 'URU', 'COL'],
    fn: ['Pablo', 'Álvaro', 'Sergio', 'Diego', 'Javier', 'Marcos', 'Iker', 'Adrián', 'Nicolás', 'Facundo', 'Santiago', 'Mateo', 'Gonzalo', 'Joaquín', 'Lautaro', 'Hugo', 'Óscar', 'Emiliano'],
    ln: ['García', 'Fernández', 'López', 'Martínez', 'Sánchez', 'Romero', 'Navarro', 'Torres', 'Domínguez', 'Vázquez', 'Ramos', 'Gil', 'Serrano', 'Molina', 'Castro', 'Ortega', 'Delgado', 'Suárez', 'Acosta', 'Medina'],
  },
  WAFR: {
    nat: ['SEN', 'CIV', 'MLI', 'CMR', 'GHA', 'GUI', 'NGA'],
    fn: ['Moussa', 'Ibrahima', 'Cheikh', 'Mamadou', 'Ousmane', 'Sékou', 'Abdoulaye', 'Kwame', 'Yaw', 'Samuel', 'Emmanuel', 'Lamine', 'Babacar', 'Idrissa', 'Seydou', 'Junior', 'Christian', 'Arnaud'],
    ln: ['Diallo', 'Traoré', 'Koné', 'Camara', 'Ndiaye', 'Sow', 'Touré', 'Mensah', 'Boateng', 'Kouassi', 'Bamba', 'Sylla', 'Coulibaly', 'Diop', 'Fofana', 'Keita', 'Mbaye', 'Eto\'o Mbia', 'Ouattara', 'Sarr'],
  },
  MAGH: {
    nat: ['MAR', 'ALG', 'TUN'],
    fn: ['Yassine', 'Karim', 'Mehdi', 'Ilyes', 'Sofiane', 'Amine', 'Bilal', 'Hakim', 'Nabil', 'Riyad', 'Zakaria', 'Achraf', 'Walid', 'Anis', 'Ayoub'],
    ln: ['Benali', 'Haddad', 'Mansouri', 'Belkacem', 'Ziani', 'Brahimi', 'El Amrani', 'Bouzid', 'Cherif', 'Saïdi', 'Kaddour', 'Hamdi', 'Rahmani', 'Lakhdar', 'Ferhat'],
  },
  NORD: {
    nat: ['NED', 'DEN', 'SWE', 'GER', 'NOR', 'BEL'],
    fn: ['Lars', 'Jens', 'Mats', 'Erik', 'Niklas', 'Jonas', 'Sven', 'Kasper', 'Daan', 'Bram', 'Lukas', 'Felix', 'Tobias', 'Emil', 'Oskar', 'Ruben', 'Stijn', 'Magnus'],
    ln: ['Jansen', 'de Vries', 'Bakker', 'Visser', 'Nielsen', 'Hansen', 'Larsson', 'Lindqvist', 'Schmidt', 'Becker', 'Hoffmann', 'Andersen', 'Berg', 'Dahl', 'Peeters', 'Maes', 'Vermeer', 'Holm', 'Strand', 'Kruger'],
  },
  ANGLO: {
    nat: ['ENG', 'ENG', 'IRL', 'SCO', 'WAL', 'USA'],
    fn: ['Jack', 'Harry', 'Oliver', 'George', 'Callum', 'Ryan', 'Jamie', 'Connor', 'Liam', 'Ethan', 'Mason', 'Kieran', 'Declan', 'Tyler', 'Owen', 'Reece'],
    ln: ['Smith', 'Walker', 'Hughes', 'Clarke', 'Turner', 'Wright', 'Hall', 'Cooper', 'Murphy', 'Kelly', 'Doyle', 'Bennett', 'Morgan', 'Fletcher', 'Ward', 'Barnes', 'Kennedy', 'Price'],
  },
  EST: {
    nat: ['CRO', 'SRB', 'POL', 'CZE', 'UKR'],
    fn: ['Luka', 'Ivan', 'Marko', 'Nikola', 'Dusan', 'Filip', 'Jakub', 'Tomas', 'Mateusz', 'Andriy', 'Petar', 'Stefan'],
    ln: ['Kovačić', 'Horvat', 'Petrović', 'Jovanović', 'Nowak', 'Kowalski', 'Novák', 'Dvořák', 'Shevchuk', 'Babić', 'Marić', 'Lewandowicz', 'Popović', 'Kral'],
  },
};
export const REGION_WEIGHTS = [['FRA', 42], ['WAFR', 13], ['MAGH', 9], ['LUSO', 8], ['HISP', 8], ['NORD', 8], ['ANGLO', 5], ['EST', 7]];

export const MANAGER_NAMES = ['P. Verdier', 'A. Castagne', 'J. Morel', 'R. Albertini', 'S. Kaboré', 'L. Ferrand', 'M. de Groot', 'H. Benzarti', 'T. Laporte', 'D. Ilić', 'C. Rouvière', 'E. Santana', 'F. Lindholm', 'G. Pasquet', 'N. Okafor', 'O. Reyes', 'B. Varenne', 'V. Mazur', 'K. Holt', 'Y. Ait-Ali'];

// Attributs : VIT TEC PAS TIR DEF PHY GAR
export const ATTRS = ['vit', 'tec', 'pas', 'tir', 'def', 'phy', 'gar'];
export const ATTR_LABEL = { vit: 'Vitesse', tec: 'Technique', pas: 'Passe', tir: 'Finition', def: 'Défense', phy: 'Physique', gar: 'Gardien' };

export const POS = ['GB', 'DC', 'DG', 'DD', 'MDC', 'MC', 'MOC', 'AG', 'AD', 'BU'];
export const POS_LINE = { GB: 'G', DC: 'D', DG: 'D', DD: 'D', MDC: 'M', MC: 'M', MOC: 'M', AG: 'A', AD: 'A', BU: 'A' };
export const POS_LABEL = { GB: 'Gardien', DC: 'Défenseur central', DG: 'Latéral gauche', DD: 'Latéral droit', MDC: 'Milieu défensif', MC: 'Milieu central', MOC: 'Meneur de jeu', AG: 'Ailier gauche', AD: 'Ailier droit', BU: 'Buteur' };
export const WEIGHTS = {
  GB: { gar: 0.78, phy: 0.08, pas: 0.09, vit: 0.05 },
  DC: { def: 0.52, phy: 0.24, pas: 0.09, vit: 0.1, tec: 0.05 },
  DG: { def: 0.36, vit: 0.25, pas: 0.15, phy: 0.12, tec: 0.12 },
  DD: { def: 0.36, vit: 0.25, pas: 0.15, phy: 0.12, tec: 0.12 },
  MDC: { def: 0.36, pas: 0.25, phy: 0.2, tec: 0.14, vit: 0.05 },
  MC: { pas: 0.34, tec: 0.25, def: 0.12, phy: 0.14, tir: 0.09, vit: 0.06 },
  MOC: { pas: 0.3, tec: 0.31, tir: 0.24, vit: 0.15 },
  AG: { vit: 0.3, tec: 0.3, tir: 0.2, pas: 0.2 },
  AD: { vit: 0.3, tec: 0.3, tir: 0.2, pas: 0.2 },
  BU: { tir: 0.46, vit: 0.2, tec: 0.14, phy: 0.2 },
};
// Postes voisins (familiarité 0.9)
export const NEAR = {
  GB: [], DC: ['MDC'], DG: ['DD', 'AG'], DD: ['DG', 'AD'], MDC: ['DC', 'MC'], MC: ['MDC', 'MOC'],
  MOC: ['MC', 'BU', 'AG', 'AD'], AG: ['AD', 'MOC', 'DG'], AD: ['AG', 'MOC', 'DD'], BU: ['MOC', 'AG', 'AD'],
};

export const FORMATIONS = {
  '4-4-2': ['GB', 'DD', 'DC', 'DC', 'DG', 'AD', 'MC', 'MC', 'AG', 'BU', 'BU'],
  '4-3-3': ['GB', 'DD', 'DC', 'DC', 'DG', 'MDC', 'MC', 'MC', 'AD', 'BU', 'AG'],
  '4-2-3-1': ['GB', 'DD', 'DC', 'DC', 'DG', 'MDC', 'MDC', 'AD', 'MOC', 'AG', 'BU'],
  '3-5-2': ['GB', 'DC', 'DC', 'DC', 'DD', 'MDC', 'MC', 'MC', 'DG', 'BU', 'BU'],
  '5-3-2': ['GB', 'DD', 'DC', 'DC', 'DC', 'DG', 'MC', 'MDC', 'MC', 'BU', 'BU'],
  '4-1-4-1': ['GB', 'DD', 'DC', 'DC', 'DG', 'MDC', 'AD', 'MC', 'MC', 'AG', 'BU'],
};
// Coordonnées (x 0-100 gauche→droite, y 0-100 haut=attaque) pour l'affichage terrain
export const FORMATION_XY = {
  '4-4-2': [[50, 92], [85, 72], [62, 76], [38, 76], [15, 72], [85, 46], [62, 50], [38, 50], [15, 46], [62, 20], [38, 20]],
  '4-3-3': [[50, 92], [85, 72], [62, 76], [38, 76], [15, 72], [50, 58], [68, 44], [32, 44], [84, 20], [50, 15], [16, 20]],
  '4-2-3-1': [[50, 92], [85, 72], [62, 76], [38, 76], [15, 72], [62, 58], [38, 58], [82, 34], [50, 36], [18, 34], [50, 14]],
  '3-5-2': [[50, 92], [72, 76], [50, 78], [28, 76], [88, 48], [50, 60], [68, 44], [32, 44], [12, 48], [62, 18], [38, 18]],
  '5-3-2': [[50, 92], [88, 66], [70, 76], [50, 78], [30, 76], [12, 66], [72, 46], [50, 54], [28, 46], [62, 18], [38, 18]],
  '4-1-4-1': [[50, 92], [85, 72], [62, 76], [38, 76], [15, 72], [50, 60], [85, 40], [62, 44], [38, 44], [15, 40], [50, 15]],
};

export const STYLES = {
  equilibre: { label: 'Équilibré', desc: 'Aucun excès, solide partout.' },
  possession: { label: 'Possession', desc: 'Contrôle du milieu, moins de transitions.' },
  contre: { label: 'Contre', desc: 'Bloc compact, punit les équipes qui montent.' },
  direct: { label: 'Direct', desc: 'Verticalité, plus d\'occasions, moins de maîtrise.' },
};
export const MENTALITY = { def: 'Prudente', bal: 'Équilibrée', att: 'Offensive' };
export const PRESSING = { low: 'Bas', mid: 'Médian', high: 'Haut' };
export const LINE = { low: 'Basse', mid: 'Médiane', high: 'Haute' };

export const ROLES = {
  star: { label: 'Joueur vedette', rank: 0, f: 1.22 },
  titulaire: { label: 'Titulaire', rank: 1, f: 1.05 },
  rotation: { label: 'Rotation', rank: 2, f: 0.92 },
  remplacant: { label: 'Remplaçant', rank: 3, f: 0.8 },
  espoir: { label: 'Espoir', rank: 4, f: 0.72 },
};

export const PERSONALITIES = {
  pro: { label: 'Professionnel', desc: 'Progresse plus vite, rarement mécontent.' },
  ambitieux: { label: 'Ambitieux', desc: 'Veut jouer plus haut, sensible aux grands clubs.' },
  loyal: { label: 'Loyal', desc: 'Attaché au club, accepte des efforts salariaux.' },
  mercenaire: { label: 'Mercenaire', desc: 'Le salaire avant tout.' },
  volcan: { label: 'Tempérament', desc: 'Humeur instable, plus de cartons.' },
  leader: { label: 'Leader', desc: 'Stabilise le moral du vestiaire.' },
  equilibre: { label: 'Équilibré', desc: 'Rien à signaler.' },
};
export const PERS_WEIGHTS = [['equilibre', 34], ['pro', 16], ['ambitieux', 14], ['loyal', 10], ['mercenaire', 10], ['volcan', 8], ['leader', 8]];

export const AGENTS = {
  raisonnable: { label: 'Raisonnable', mult: 0.97, patience: 5, fee: 0.04 },
  dur: { label: 'Dur en affaires', mult: 1.06, patience: 4, fee: 0.07 },
  requin: { label: 'Requin', mult: 1.16, patience: 3, fee: 0.1 },
};

export const TRAINING = {
  collectif: { label: 'Collectif', desc: 'Automatismes et cohésion, assimilation tactique.' },
  physique: { label: 'Physique', desc: 'Vitesse, endurance, moins de blessures.' },
  technique: { label: 'Technique', desc: 'Technique, passe et finition.' },
  jeunes: { label: 'Jeunes', desc: 'Priorité aux moins de 21 ans.' },
  repos: { label: 'Récupération', desc: 'Fraîcheur et moral, aucune progression.' },
};
export const INTENSITY = { low: 'Légère', mid: 'Normale', high: 'Intense' };

export const ROUNDS = (TEAMS_PER_DIV - 1) * 2; // 22 journées
export const SUMMER_OPEN_UNTIL = 2; // fenêtre d'été jusqu'à la J2 incluse
export const WINTER = [10, 12]; // fenêtre d'hiver après la J10, jusqu'à la J12
export const SEASON_WEEKS = 52;
