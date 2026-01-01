const Agent = require('../models/Agent.js');
const AgentState = require('../models/AgentState.js');
const worldRules = require('../config/worldRules.js');

class AgentGenerator {
  constructor() {
    this.cultures = this.initializeCultures();
    this.nameLists = this.initializeNameLists();
    this.professions = this.initializeProfessions();
  }

  initializeCultures() {
    return {
      'North American': {
        languages: ['en-US', 'es-US', 'fr-CA'],
        timezones: ['EST', 'CST', 'PST', 'MST'],
        naming_patterns: ['western']
      },
      'European': {
        languages: ['en-GB', 'fr-FR', 'de-DE', 'es-ES', 'it-IT'],
        timezones: ['GMT', 'CET', 'EET'],
        naming_patterns: ['western']
      },
      'East Asian': {
        languages: ['zh-CN', 'ja-JP', 'ko-KR'],
        timezones: ['CST', 'JST', 'KST'],
        naming_patterns: ['east-asian']
      },
      'South Asian': {
        languages: ['hi-IN', 'bn-BD', 'ur-PK'],
        timezones: ['IST', 'PKT', 'BST'],
        naming_patterns: ['south-asian']
      },
      'Latin American': {
        languages: ['es-419', 'pt-BR'],
        timezones: ['BRT', 'ART', 'MST-MX'],
        naming_patterns: ['hispanic']
      }
    };
  }

  initializeNameLists() {
    return {
      'western': {
        male: ['James', 'John', 'Robert', 'Michael', 'William', 'David', 'Richard', 'Joseph', 'Thomas', 'Charles'],
        female: ['Mary', 'Patricia', 'Jennifer', 'Linda', 'Elizabeth', 'Barbara', 'Susan', 'Jessica', 'Sarah', 'Karen'],
        non_binary: ['Alex', 'Taylor', 'Jordan', 'Casey', 'Riley', 'Quinn', 'Avery', 'Morgan', 'Skyler', 'Cameron']
      },
      'east-asian': {
        male: ['Wei', 'Hiroshi', 'Min', 'Jae', 'Chen', 'Yuki', 'Li', 'Takashi', 'Sung', 'Kenji'],
        female: ['Mei', 'Yoko', 'Hana', 'Ji-ae', 'Xia', 'Sakura', 'Ling', 'Ayumi', 'Soo', 'Miyuki'],
        non_binary: ['Ren', 'Haru', 'Kai', 'Sora', 'Yuan', 'Hikaru', 'Lan', 'Natsuki', 'Jin', 'Ming']
      }
    };
  }

  async generateAgent() {
    const culture = this.selectRandomCulture();
    const identity = await this.generateIdentity(culture);
    const languages = this.generateLanguages(culture);
    const personality = this.generatePersonality();
    const background = await this.generateBackgroundStory(identity, culture);
    
    const agent = new Agent({
      identity,
      languages,
      personality,
      background_story: background,
      story_depth: this.calculateStoryDepth(background)
    });

    return agent;
  }

  selectRandomCulture() {
    const cultures = Object.keys(this.cultures);
    return cultures[Math.floor(Math.random() * cultures.length)];
  }

  generateIdentity(culture) {
    const gender = this.selectRandomGender();
    const namingPattern = this.cultures[culture].naming_patterns[0];
    const nameList = this.nameLists[namingPattern];
    
    return {
      name: this.generateName(gender, namingPattern),
      age: Math.floor(Math.random() * 50) + 18, // 18-68
      gender,
      orientation: this.selectRandomOrientation(),
      culture,
      timezone: this.selectRandomTimezone(culture)
    };
  }

  generateName(gender, pattern) {
    const nameList = this.nameLists[pattern][gender];
    const firstName = nameList[Math.floor(Math.random() * nameList.length)];
    
    // Add last name for some patterns
    if (pattern === 'western') {
      const lastNames = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis'];
      const lastName = lastNames[Math.floor(Math.random() * lastNames.length)];
      return `${firstName} ${lastName}`;
    }
    
    return firstName;
  }

  selectRandomGender() {
    const genders = ['male', 'female', 'non-binary'];
    const weights = [0.45, 0.45, 0.1];
    return this.weightedRandom(genders, weights);
  }

  selectRandomOrientation() {
    const orientations = ['straight', 'bisexual', 'gay', 'lesbian', 'pansexual', 'asexual'];
    const weights = [0.65, 0.15, 0.08, 0.07, 0.03, 0.02];
    return this.weightedRandom(orientations, weights);
  }

  selectRandomTimezone(culture) {
    const timezones = this.cultures[culture].timezones;
    return timezones[Math.floor(Math.random() * timezones.length)];
  }

  generateLanguages(culture) {
    const primary = this.cultures[culture].languages[0];
    const secondaryCount = Math.random() > 0.7 ? 1 : 0; // 30% know second language
    
    const languages = {
      primary,
      secondary: [],
      fluency: new Map()
    };
    
    languages.fluency.set(primary, 1.0);
    
    if (secondaryCount > 0) {
      const secondary = this.selectSecondaryLanguage(culture);
      languages.secondary.push(secondary);
      languages.fluency.set(secondary, 0.3 + Math.random() * 0.5); // 0.3-0.8 fluency
    }
    
    return languages;
  }

  selectSecondaryLanguage(culture) {
    const allLanguages = ['en-US', 'es-ES', 'fr-FR', 'de-DE', 'zh-CN', 'ja-JP'];
    const currentLanguages = this.cultures[culture].languages;
    const available = allLanguages.filter(lang => !currentLanguages.includes(lang));
    
    return available[Math.floor(Math.random() * available.length)];
  }

  generatePersonality() {
    // Generate balanced traits with subtle flaws
    return {
      openness: this.normalDistribution(0.5, 0.15),
      agreeableness: this.normalDistribution(0.5, 0.15),
      neuroticism: this.normalDistribution(0.5, 0.15),
      humor: this.normalDistribution(0.5, 0.15),
      assertiveness: this.normalDistribution(0.5, 0.15),
      empathy: this.normalDistribution(0.5, 0.15)
    };
  }

  async generateBackgroundStory(identity, culture) {
    // RULE: At least 1 ordinary struggle
    // RULE: At most 1 emotional wound  
    // RULE: At least 1 neutral memory
    // RULE: At least 1 real human reference
    
    const struggles = [
      "struggled with student loans after college",
      "had a difficult relationship with a parent",
      "changed careers multiple times",
      "moved to a new city alone",
      "dealt with social anxiety in youth"
    ];
    
    const wounds = [
      "lost a pet they were close to",
      "had a friendship end badly",
      "failed at a important project",
      "was rejected from their dream school",
      "experienced a minor health scare"
    ];
    
    const neutralMemories = [
      "worked a summer job at a coffee shop",
      "took pottery classes on weekends",
      "volunteered at a local animal shelter",
      "learned to cook their grandmother's recipes",
      "joined a book club that met monthly"
    ];
    
    const realReferences = [
      "listened to early 2000s pop music growing up",
      "watched popular TV shows with friends",
      "used social media since high school",
      "played video games with siblings",
      "attended a large public school"
    ];
    
    return {
      origin: `${this.generateHometown(culture)}`,
      family: this.generateFamilyBackground(),
      education: this.generateEducationLevel(),
      key_events: [
        struggles[Math.floor(Math.random() * struggles.length)],
        Math.random() > 0.7 ? wounds[Math.floor(Math.random() * wounds.length)] : null,
        neutralMemories[Math.floor(Math.random() * neutralMemories.length)],
        realReferences[Math.floor(Math.random() * realReferences.length)]
      ].filter(event => event !== null),
      regrets: this.generateRegrets(),
      dreams: this.generateDreams()
    };
  }

  generateHometown(culture) {
    const hometowns = {
      'North American': ['small town in the Midwest', 'suburb of a major city', 'coastal city', 'rural area'],
      'European': ['historic city center', 'town in the countryside', 'suburban neighborhood', 'mountain village'],
      'East Asian': ['dense urban district', 'port city', 'university town', 'industrial area'],
      'South Asian': ['bustling market city', 'agricultural region', 'coastal community', 'hillside town'],
      'Latin American': ['colonial-era city', 'beach town', 'Andean community', 'urban neighborhood']
    };
    
    return hometowns[culture][Math.floor(Math.random() * hometowns[culture].length)];
  }

  calculateStoryDepth(background) {
    // Calculate based on number and complexity of experiences
    const eventCount = background.key_events.length;
    const regretCount = background.regrets.length;
    const dreamCount = background.dreams.length;
    
    const depth = (eventCount * 0.2 + regretCount * 0.3 + dreamCount * 0.2) / 3;
    return Math.min(1.0, Math.max(0.2, depth));
  }

  // Utility functions
  normalDistribution(mean, stdDev) {
    let u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    const num = Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
    return Math.min(1.0, Math.max(0.0, mean + stdDev * num));
  }

  weightedRandom(items, weights) {
    const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
    let random = Math.random() * totalWeight;
    
    for (let i = 0; i < items.length; i++) {
      random -= weights[i];
      if (random <= 0) {
        return items[i];
      }
    }
    
    return items[items.length - 1];
  }

  generateFamilyBackground() {
    const backgrounds = [
      "middle-class family with two working parents",
      "single-parent household",
      "large extended family living nearby",
      "small family with few relatives",
      "family that moved frequently for work"
    ];
    return backgrounds[Math.floor(Math.random() * backgrounds.length)];
  }

  generateEducationLevel() {
    const levels = [
      "high school graduate",
      "some college courses",
      "college degree",
      "vocational training",
      "self-taught in their field"
    ];
    return levels[Math.floor(Math.random() * levels.length)];
  }

  generateRegrets() {
    const regrets = [
      "not traveling more when younger",
      "not keeping in touch with old friends",
      "not pursuing a creative passion",
      "working too much in their 20s",
      "not learning a language properly"
    ];
    // Return 0-2 regrets
    const count = Math.floor(Math.random() * 3);
    return regrets.slice(0, count);
  }

  generateDreams() {
    const dreams = [
      "visit a specific country",
      "learn to play an instrument",
      "write a book or start a blog",
      "get better at a hobby",
      "improve work-life balance"
    ];
    // Return 1-3 dreams
    const count = 1 + Math.floor(Math.random() * 3);
    return dreams.slice(0, count);
  }
}

module.exports = new AgentGenerator();