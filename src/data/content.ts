import type { MetricId, SceneId, WordId } from '../sim/types'

export type Lang = 'en' | 'fr'

/** Each language has its own address, so search engines can find both. */
export const paths: Record<Lang, string> = { en: '/', fr: '/fr/' }

export type FigureName = 'ships' | 'tracking' | 'breakout' | 'textures' | 'doctor' | 'videos' | 'shell' | 'sudoku'

export const links = {
  github: 'https://github.com/leviathe',
  linkedin: 'https://www.linkedin.com/in/paul-pazart/',
}

/** Projects without a link here are shown as not published. */
export const repos: Partial<Record<FigureName, string>> = {
  ships: 'https://github.com/leviathe/kaggle-navire-2025',
  tracking: 'https://github.com/leviathe/ml-tracking',
  videos: 'https://github.com/leviathe/recommender-system-final-project',
  shell: 'https://github.com/leviathe/42sh',
  sudoku: 'https://github.com/leviathe/ocr',
}

interface Project {
  id: FigureName
  title: string
  line: string
  description: string
  specs: [label: string, value: string][]
}

const en = {
  title: 'Paul Pazart, AI engineer in computer vision and robotics',
  meta: {
    description: 'Paul Pazart is an AI engineer in computer vision, studying mechatronics at UTC. Projects, experience and four robots to drive.',
    share: 'Projects, experience and four robots to drive.',
    image: '/preview.png',
    imageAlt: 'Paul Pazart. A robot arm sorts objects from a conveyor belt into a cart.',
  },
  cv: { file: '/cv-paul-pazart-en.pdf', label: 'Download my CV' },
  plain: 'Four robots live here too. They only move with JavaScript.',
  skip: 'Skip to projects',
  sections: 'Sections',
  nav: { projects: 'Projects', experience: 'Experience', skills: 'Skills', contact: 'Contact' },
  dark: 'Dark',
  darkLabel: 'Dark theme',
  hero: {
    pitch: 'I teach machines to see. Next up, to move.',
    detail: 'Paul Pazart, AI engineer, now studying mechatronics at UTC. Computer vision and deep learning on one side, robots on the other.',
    linkedin: 'Message me on LinkedIn',
    projects: 'See projects',
    nameLabel: 'Playable name: each letter is a note',
    note: 'note',
  },
  sim: {
    choose: 'Choose a robot',
    loading: 'Waking the robots up',
    offline: 'The robots did not finish downloading. Reload the page to give them another chance.',
    failed: 'The robots need WebGL, and this browser has it turned off. The projects below work without it.',
    scenes: {
      arm: { name: 'Sorting arm', action: 'Grab / drop', line: 'Fills one cart after another. Does not do cones.' },
      sub: { name: 'Submarine', action: 'Scan', line: 'Scans every coral, then again. Nobody mentions the wreck.' },
      rover: { name: 'Mars rover', action: 'Drill / store', line: 'Drills, delivers, drives off again. The parking is excellent.' },
      home: { name: 'Humanoid', action: 'Pick up / drop', line: 'Decades of robotics research, and it does the laundry.' },
    } as Record<SceneId, { name: string; action: string; line: string }>,
    metrics: {
      sorted: 'Objects sorted', load: 'Cart load', angle: 'Base angle', reach: 'Reach',
      depth: 'Depth', heading: 'Heading', speed: 'Speed', corals: 'Corals scanned', distance: 'Distance',
      slope: 'Slope', samples: 'Samples stored', steps: 'Steps', room: 'Room', laundry: 'Laundry collected',
      carrying: 'Hands full', status: 'Status',
    } as Record<MetricId, string>,
    words: {
      manual: 'You are driving', picking: 'Picking', placing: 'Placing', swapping: 'Changing carts', cruising: 'Cruising',
      scanning: 'Scanning', driving: 'Driving', drilling: 'Drilling', storing: 'Storing', returning: 'Heading back', walking: 'Walking', tidying: 'Tidying',
      kitchen: 'Kitchen', bedroom: 'Bedroom', living: 'Living room', yes: 'Yes', no: 'No',
    } as Record<WordId, string>,
    autopilot: 'Autopilot',
    vision: 'Robot vision',
    views: { model: 'Off', ascii: 'ASCII', lidar: 'LiDAR' },
    freeze: 'Freeze',
    driveLabel: 'Drive the robot',
    moves: { left: 'Turn left', right: 'Turn right', forward: 'Forward', back: 'Back', extend: 'Extend', retract: 'Retract', rise: 'Up', lower: 'Down' },
    keysLabel: 'Arrow keys drive the robot, space acts, R and F go up and down.',
    hint: 'Or click the scene and use the arrow keys and space.',
    hintLift: 'R and F go up and down.',
  },
  projects: {
    heading: 'Things I built, and what they are like to live with',
    code: 'Code',
    view: 'View on GitHub',
    unpublished: 'Not published',
    items: [
      {
        id: 'ships',
        title: 'Ship recognition',
        line: 'Tells a destroyer from a fishing boat. Most of the time.',
        description: 'A convolutional network designed and trained from scratch for a Kaggle competition with 120 teams. Class weights stand up for the ship types that have few images.',
        specs: [['Accuracy', '79% overall'], ['Weak spot', 'Very small fishing boats (F1 of 45%)'], ['Built with', 'TensorFlow, Keras']],
      },
      {
        id: 'tracking',
        title: 'Pedestrian tracking',
        line: 'Remembers who is who in a crowd. Better than I do at parties.',
        description: 'Gives each person in a video an identity and holds on to it. A Kalman filter guesses where everyone goes next, then box overlap and appearance settle the matter.',
        specs: [['Input', 'YOLOv5 detections on ADL-Rundle-6'], ['Method', 'Kalman filter, IoU, re-identification'], ['Built with', 'PyTorch, OpenCV, NumPy']],
      },
      {
        id: 'breakout',
        title: 'Breakout agent',
        line: 'Learns Breakout by staring at pixels. Nobody told it the rules.',
        description: 'A Double Deep Q-Network that sees four stacked frames and scores every possible move. Every brick is a reward, which explains its enthusiasm for demolition.',
        specs: [['Model', 'Double DQN, 3 convolution layers, 512 units'], ['Status', 'Still learning'], ['Built with', 'PyTorch, TorchRL, Gymnasium']],
      },
      {
        id: 'textures',
        title: 'Minecraft textures',
        line: 'Draws Minecraft blocks. They come out square, which is a good start.',
        description: 'A VQ-VAE, an autoencoder that sums up a texture as a few entries from a learned codebook, then draws new ones from them. Based on the paper that introduced the method.',
        specs: [['Model', 'VQ-VAE'], ['Paper', 'Neural Discrete Representation Learning, DeepMind, 2017']],
      },
      {
        id: 'doctor',
        title: 'Multi-agent doctor',
        line: 'A second opinion, from several agents at once.',
        description: 'A decentralised group of AI agents reads what someone describes and coordinates to detect a possible disease. Please keep your actual doctor.',
        specs: [['Built with', 'PyTorch, Hugging Face Transformers']],
      },
      {
        id: 'videos',
        title: 'Video recommendations',
        line: 'You liked this project? There are seven others.',
        description: 'Three ways to guess the next short video someone will watch: from people like them, from what the videos contain, or from a mix of both. In my tests, content alone won. People like them were not much help.',
        specs: [['Data', 'KuaiRec, short videos'], ['Methods', 'Matrix factorisation (NMF), tag profiles, hybrid'], ['Built with', 'scikit-learn, pandas, NumPy']],
      },
      {
        id: 'shell',
        title: '42sh',
        line: 'The world had enough shells. We wrote one anyway.',
        description: 'A POSIX shell in C, by a team of four, with its own lexer, syntax tree, executor and built-in commands.',
        specs: [['Built with', 'C, Autotools']],
      },
      {
        id: 'sudoku',
        title: 'Sudoku reader',
        line: 'Takes the photo, does the sudoku, removes all the fun.',
        description: 'Finds the grid in a picture, reads the digits, solves the puzzle and displays the answer. A team project at EPITA.',
        specs: [['Built with', 'C, GTK, Hough transform']],
      },
    ] as Project[],
  },
  hackathons: {
    heading: 'Two hackathons, one win',
    items: [
      { period: 'July 2026', title: 'Hackathon at the Assemblée nationale', description: 'My team built an app that analyses survey responses and draws out trends and opinions, so that someone can finally read what everyone answered.' },
      { period: 'November 2025', title: 'Winner at the Drone Defense Hackathon', description: 'My team won the “Deliver in crisis” challenge at the Grand Palais in Paris, during the Adopt AI summit. Our supply drones plan their own route in jammed areas, without GPS or internet. Think Uber Eats, but on the front line.' },
    ],
  },
  experience: {
    heading: 'People who trusted me with their computers',
    items: [
      { id: 'aubay', period: '2026', role: 'Final-year internship in AI', company: 'Aubay', description: 'I weighed corals without touching them: an image segmentation pipeline estimated their weight, and a model predicted their health from factors such as shading.', tools: 'PyTorch, Transformers, Hugging Face' },
      { id: 'papernest', period: '2024 to 2025', role: 'QA engineering internship', company: 'Papernest', description: 'I broke things before users could. End-to-end and regression tests kept legacy applications stable through upgrades and migrations.', tools: 'Cypress, Playwright, TypeScript' },
      { id: 'epita', period: '2023 to 2024', role: 'Computer lab teaching assistant', company: 'EPITA', description: 'I explained pointers to the students in the years below: C and Rust classes, lab sessions, course material and the exercises to go with them.', tools: 'C, Rust, LaTeX' },
    ],
  },
  skills: {
    heading: 'Skills, with evidence',
    names: ['Computer vision', 'PyTorch', 'Transformers', 'Reinforcement learning', 'C', 'Rust', 'Automated testing'],
  },
  education: {
    heading: 'Education',
    items: [
      { period: '2026 to 2028', degree: 'Master’s degree in mechatronics', school: 'UTC, Compiègne. Part of the Sorbonne University Alliance.' },
      { period: '2021 to 2026', degree: 'Engineering degree in artificial intelligence', school: 'EPITA, France. Specialised in computer vision.' },
    ],
  },
  contact: { heading: 'Need a pair of eyes?', linkedin: 'Message me on LinkedIn', github: 'Read my code on GitHub' },
}

export type Content = typeof en

const fr: Content = {
  title: 'Paul Pazart, ingénieur IA en vision et robotique',
  meta: {
    description: 'Paul Pazart est ingénieur IA en vision par ordinateur, en master de mécatronique à l’UTC. Projets, parcours et quatre robots à piloter.',
    share: 'Projets, parcours et quatre robots à piloter.',
    image: '/preview-fr.png',
    imageAlt: 'Paul Pazart. Un bras robotique trie des objets d’un tapis roulant vers un chariot.',
  },
  cv: { file: '/cv-paul-pazart-fr.pdf', label: 'Télécharger mon CV' },
  plain: 'Quatre robots vivent aussi ici. Ils ne bougent qu’avec JavaScript.',
  skip: 'Aller aux projets',
  sections: 'Sections',
  nav: { projects: 'Projets', experience: 'Parcours', skills: 'Savoir-faire', contact: 'Contact' },
  dark: 'Nuit',
  darkLabel: 'Nuit, thème sombre',
  hero: {
    pitch: 'J’apprends aux machines à voir. Et maintenant, à bouger.',
    detail: 'Paul Pazart, ingénieur IA, en master de mécatronique à l’UTC. Vision par ordinateur et deep learning d’un côté, robots de l’autre.',
    linkedin: 'M’écrire sur LinkedIn',
    projects: 'Voir les projets',
    nameLabel: 'Nom jouable\u00a0: chaque lettre est une note',
    note: 'note',
  },
  sim: {
    choose: 'Choisir un robot',
    loading: 'Réveil des robots',
    offline: 'Les robots n’ont pas fini de se télécharger. Rechargez la page pour leur laisser une autre chance.',
    failed: 'Les robots ont besoin de WebGL, désactivé dans ce navigateur. Les projets plus bas s’en passent très bien.',
    scenes: {
      arm: { name: 'Bras trieur', action: 'Saisir / lâcher', line: 'Il remplit chariot après chariot. Il ne fait pas les cônes.' },
      sub: { name: 'Sous-marin', action: 'Scanner', line: 'Il scanne les coraux en boucle. Personne ne parle de l’épave.' },
      rover: { name: 'Rover martien', action: 'Forer / ranger', line: 'Il fore, rapporte et repart. Au moins, on se gare facilement.' },
      home: { name: 'Humanoïde', action: 'Prendre / poser', line: 'Des décennies de recherche en robotique, et il ramasse le linge.' },
    },
    metrics: {
      sorted: 'Objets triés', load: 'Chariot', angle: 'Angle de base', reach: 'Portée',
      depth: 'Profondeur', heading: 'Cap', speed: 'Vitesse', corals: 'Coraux scannés', distance: 'Distance',
      slope: 'Pente', samples: 'Échantillons', steps: 'Pas', room: 'Pièce', laundry: 'Linge ramassé',
      carrying: 'Mains pleines', status: 'État',
    },
    words: {
      manual: 'Vous pilotez', picking: 'Saisie', placing: 'Dépose', swapping: 'Relève des chariots', cruising: 'En route',
      scanning: 'Scan', driving: 'En route', drilling: 'Forage', storing: 'Dépôt', returning: 'Retour à la base', walking: 'En marche', tidying: 'Rangement',
      kitchen: 'Cuisine', bedroom: 'Chambre', living: 'Salon', yes: 'Oui', no: 'Non',
    },
    autopilot: 'Pilote auto',
    vision: 'Vision robot',
    views: { model: 'Non', ascii: 'ASCII', lidar: 'LiDAR' },
    freeze: 'Figer',
    driveLabel: 'Piloter le robot',
    moves: { left: 'Tourner à gauche', right: 'Tourner à droite', forward: 'Avancer', back: 'Reculer', extend: 'Tendre', retract: 'Replier', rise: 'Monter', lower: 'Descendre' },
    keysLabel: 'Les flèches pilotent le robot, espace agit, R et F montent et descendent.',
    hint: 'Ou cliquez sur la scène, puis flèches et espace.',
    hintLift: 'R et F pour monter et descendre.',
  },
  projects: {
    heading: 'Ce que j’ai construit, et comment ça se comporte',
    code: 'Code',
    view: 'Voir sur GitHub',
    unpublished: 'Non publié',
    items: [
      {
        id: 'ships',
        title: 'Reconnaissance de navires',
        line: 'Distingue un destroyer d’un bateau de pêche. La plupart du temps.',
        description: 'Un réseau convolutif conçu et entraîné de zéro pour une compétition Kaggle à 120 équipes. Des poids de classe défendent les types de navires qui ont peu d’images.',
        specs: [['Exactitude', '79\u00a0% au global'], ['Point faible', 'Les très petits bateaux de pêche (F1 de 45\u00a0%)'], ['Outils', 'TensorFlow, Keras']],
      },
      {
        id: 'tracking',
        title: 'Suivi de piétons',
        line: 'Retient qui est qui dans une foule. Mieux que moi en soirée.',
        description: 'Donne une identité à chaque personne d’une vidéo et ne la lâche plus. Un filtre de Kalman devine où chacun va, puis le recouvrement des cadres et l’apparence tranchent.',
        specs: [['Entrée', 'Détections YOLOv5 sur ADL-Rundle-6'], ['Méthode', 'Filtre de Kalman, IoU, ré-identification'], ['Outils', 'PyTorch, OpenCV, NumPy']],
      },
      {
        id: 'breakout',
        title: 'Agent Breakout',
        line: 'Apprend Breakout en fixant des pixels. Personne ne lui a dit les règles.',
        description: 'Un Double Deep Q-Network qui voit quatre images empilées et note chaque coup possible. Chaque brique est une récompense, d’où son goût pour la démolition.',
        specs: [['Modèle', 'Double DQN, 3 couches de convolution, 512 neurones'], ['État', 'Apprend encore'], ['Outils', 'PyTorch, TorchRL, Gymnasium']],
      },
      {
        id: 'textures',
        title: 'Textures Minecraft',
        line: 'Dessine des blocs de Minecraft. Ils sont carrés, c’est déjà ça.',
        description: 'Un VQ-VAE, c’est-à-dire un autoencodeur qui résume une texture à quelques entrées d’un dictionnaire appris, puis s’en sert pour en dessiner de nouvelles. Basé sur le papier qui a présenté la méthode.',
        specs: [['Modèle', 'VQ-VAE'], ['Papier', 'Neural Discrete Representation Learning, DeepMind, 2017']],
      },
      {
        id: 'doctor',
        title: 'Docteur multi-agents',
        line: 'Un deuxième avis, par plusieurs agents à la fois.',
        description: 'Un groupe décentralisé d’agents IA lit ce qu’une personne décrit et se coordonne pour détecter une maladie possible. Gardez quand même votre médecin.',
        specs: [['Outils', 'PyTorch, Hugging Face Transformers']],
      },
      {
        id: 'videos',
        title: 'Recommandation de vidéos',
        line: 'Vous avez aimé ce projet\u00a0? Il y en a sept autres.',
        description: 'Trois façons de deviner la prochaine vidéo courte que quelqu’un regardera\u00a0: d’après les gens qui lui ressemblent, d’après le contenu des vidéos, ou un mélange des deux. Dans mes tests, le contenu seul a gagné. Les gens qui se ressemblent n’ont pas beaucoup aidé.',
        specs: [['Données', 'KuaiRec, vidéos courtes'], ['Méthodes', 'Factorisation de matrice (NMF), profils par tags, hybride'], ['Outils', 'scikit-learn, pandas, NumPy']],
      },
      {
        id: 'shell',
        title: '42sh',
        line: 'Le monde avait assez de shells. On en a écrit un quand même.',
        description: 'Un shell POSIX en C, fait à quatre, avec son lexer, son arbre syntaxique, son exécuteur et ses commandes intégrées.',
        specs: [['Outils', 'C, Autotools']],
      },
      {
        id: 'sudoku',
        title: 'Lecteur de sudoku',
        line: 'Prend la photo, fait le sudoku, retire tout le plaisir.',
        description: 'Trouve la grille dans une image, lit les chiffres, résout le puzzle et affiche la réponse. Un projet d’équipe à l’EPITA.',
        specs: [['Outils', 'C, GTK, transformée de Hough']],
      },
    ],
  },
  hackathons: {
    heading: 'Deux hackathons, une victoire',
    items: [
      { period: 'Juillet 2026', title: 'Hackathon de l’Assemblée nationale', description: 'Mon équipe a créé une application qui analyse les réponses aux sondages et en extrait les tendances et les opinions. Quelqu’un peut enfin lire ce que tout le monde a répondu.' },
      { period: 'Novembre 2025', title: 'Vainqueur au Drone Défense Hackathon', description: 'Mon équipe a remporté le challenge «\u00a0Livrer en situation de crise\u00a0» au Grand Palais, à Paris, pendant le sommet Adopt AI. Nos drones de ravitaillement planifient seuls leur route en zone brouillée, sans GPS ni internet. Un Uber Eats, mais sur le front.' },
    ],
  },
  experience: {
    heading: 'Ceux qui m’ont confié leurs ordinateurs',
    items: [
      { id: 'aubay', period: '2026', role: 'Stage de fin d’études en IA', company: 'Aubay', description: 'J’ai pesé des coraux sans les toucher\u00a0: un pipeline de segmentation d’images estimait leur poids, et un modèle prédisait leur santé selon des facteurs comme l’ombrage.', tools: 'PyTorch, Transformers, Hugging Face' },
      { id: 'papernest', period: '2024 à 2025', role: 'Stage d’ingénieur QA', company: 'Papernest', description: 'J’ai cassé les choses avant les utilisateurs. Des tests de bout en bout et de régression ont gardé des applications historiques stables pendant les migrations.', tools: 'Cypress, Playwright, TypeScript' },
      { id: 'epita', period: '2023 à 2024', role: 'Assistant salle machine (ASM)', company: 'EPITA', description: 'J’ai expliqué les pointeurs aux promotions suivantes\u00a0: cours de C et de Rust, TP, supports de cours et préparation des exercices.', tools: 'C, Rust, LaTeX' },
    ],
  },
  skills: {
    heading: 'Savoir-faire, preuves à l’appui',
    names: ['Vision par ordinateur', 'PyTorch', 'Transformers', 'Apprentissage par renforcement', 'C', 'Rust', 'Tests automatisés'],
  },
  education: {
    heading: 'Formation',
    items: [
      { period: '2026 à 2028', degree: 'Master de mécatronique', school: 'UTC, Compiègne. Membre de l’Alliance Sorbonne Université.' },
      { period: '2021 à 2026', degree: 'Diplôme d’ingénieur en intelligence artificielle', school: 'EPITA, France. Spécialisation en vision par ordinateur.' },
    ],
  },
  contact: { heading: 'Besoin d’une paire d’yeux\u00a0?', linkedin: 'M’écrire sur LinkedIn', github: 'Lire mon code sur GitHub' },
}

export const content: Record<Lang, Content> = { en, fr }

/** Same order as skills.names: ids of the projects and jobs that show each skill. */
export const proofs = [
  ['aubay', 'ships', 'tracking', 'textures', 'sudoku'],
  ['aubay', 'tracking', 'breakout', 'doctor'],
  ['aubay', 'doctor'],
  ['breakout'],
  ['shell', 'sudoku', 'epita'],
  ['epita'],
  ['papernest'],
]
