#!/usr/bin/env node
/**
 * Test script to verify AI provider configurations
 */

const TextGenerator = require('../ai/textGenerator.js');
const aiConfig = require('../config/aiProviders.js');

async function testAIProviders() {
  console.log('Testing AI Providers Configuration...\n');
  
  // Test 1: Configuration validation
  console.log('1. Validating configuration...');
  
  const requiredProviders = ['OPENAI', 'FALLBACK'];
  for (const provider of requiredProviders) {
    if (!aiConfig[provider]) {
      console.error(`❌ Missing configuration for required provider: ${provider}`);
      process.exit(1);
    }
  }
  
  console.log('✅ Configuration validated\n');
  
  // Test 2: Provider availability
  console.log('2. Checking provider availability...');
  
  const providers = ['OPENAI', 'CLAUDE', 'GEMINI', 'LOCAL'];
  providers.forEach(provider => {
    const available = TextGenerator.isProviderAvailable(provider);
    console.log(`   ${provider}: ${available ? '✅ Available' : '❌ Not available'}`);
  });
  
  console.log(`   FALLBACK: ✅ Always available\n`);
  
  // Test 3: Test generation with each available provider
  console.log('3. Testing text generation...');
  
  const testPrompt = "Write a casual social media post about your day.";
  const testOptions = {
    language: 'en-US',
    tone: 'casual',
    maxLength: 100,
    task: 'post_generation'
  };
  
  try {
    const result = await TextGenerator.generate(testPrompt, testOptions);
    console.log(`✅ Generation successful`);
    console.log(`   Result: "${result}"\n`);
  } catch (error) {
    console.error(`❌ Generation failed: ${error.message}\n`);
  }
  
  // Test 4: Test cache functionality
  console.log('4. Testing cache functionality...');
  
  if (aiConfig.CACHE.ENABLED) {
    const cacheKey = TextGenerator.generateCacheKey(testPrompt, testOptions);
    const cached = TextGenerator.cache.has(cacheKey);
    console.log(`   Cache ${cached ? '✅ Working' : '❌ Not working'}\n`);
  } else {
    console.log('   Cache disabled\n');
  }
  
  // Test 5: Display metrics
  console.log('5. Current metrics:');
  const metrics = TextGenerator.getMetrics();
  Object.entries(metrics).forEach(([key, value]) => {
    console.log(`   ${key}: ${value}`);
  });
  
  console.log('\n✅ AI Provider testing complete!');
}

// Run tests
if (require.main === module) {
  testAIProviders()
    .then(() => process.exit(0))
    .catch(error => {
      console.error('Test failed:', error);
      process.exit(1);
    });
}

module.exports = { testAIProviders };