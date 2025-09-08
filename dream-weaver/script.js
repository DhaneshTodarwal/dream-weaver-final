const recordBtn = document.getElementById('recordBtn');
const cancelBtn = document.getElementById('cancelBtn');
const statusDiv = document.getElementById('status');
const resultDiv = document.getElementById('result');
const dreamTitleEl = document.getElementById('dreamTitle');
const narrationEl = document.getElementById('narrationText');
const sceneCaption = document.getElementById('sceneCaption');
const textarea = document.getElementById('dreamText');
const submitTextBtn = document.getElementById('submitTextBtn');

let currentController = null;
let ambientAudio = null; // To hold the ambient audio element

// --- Ambient Sound Library ---
const ambientSounds = {
  wondrous: 'https://cdn.pixabay.com/download/audio/2022/11/22/audio_a29b321141.mp3',
  calm: 'https://cdn.pixabay.com/download/audio/2022/02/07/audio_28c1433826.mp3',
  eerie: 'https://cdn.pixabay.com/download/audio/2022/08/04/audio_354c30119a.mp3',
  adventurous: 'https://cdn.pixabay.com/download/audio/2022/05/05/audio_67d193c63c.mp3',
  mysterious: 'https://cdn.pixabay.com/download/audio/2022/08/02/audio_854826644a.mp3',
};

function playAmbientSound(mood) {
  if (ambientAudio) {
    ambientAudio.pause();
    ambientAudio = null;
  }
  if (mood && ambientSounds[mood]) {
    console.log(`[AMBIENCE] Playing mood: ${mood}`);
    ambientAudio = new Audio(ambientSounds[mood]);
    ambientAudio.loop = true;
    ambientAudio.volume = 0.3; // Start softly
    ambientAudio.play().catch(e => console.error('[AMBIENCE] Autoplay failed:', e));
  } else {
    console.log(`[AMBIENCE] No valid mood found: ${mood}`);
  }
}
// --- End Ambient Sound ---

window.SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
let recognition;
try {
  recognition = new window.SpeechRecognition();
  recognition.interimResults = false;
} catch (e) {
  statusDiv.textContent = 'Speech Recognition not supported in this browser.';
}

if (recognition) {
  recordBtn.addEventListener('click', () => {
    statusDiv.innerText = 'Listening...';
    try {
      recognition.start();
    } catch (e) {
      console.error('Speech recognition error:', e);
      statusDiv.innerText = 'Error starting voice recognition: ' + e.message;
    }
  });

  recognition.addEventListener('result', (e) => {
    const transcript = e.results[0][0].transcript;
    console.log('Voice transcript captured:', transcript);
    statusDiv.innerText = 'Dream captured! Weaving...';
    weaveTheDream(transcript);
  });

  recognition.addEventListener('end', () => {
    console.log('Speech recognition ended');
    if (statusDiv.innerText.startsWith('Listening')) {
      statusDiv.innerText = 'No speech detected. Try again.';
    }
  });

  recognition.addEventListener('error', (e) => {
    console.error('Speech recognition error:', e.error);
    statusDiv.innerText = 'Voice error: ' + e.error + '. Try again or use text input.';
  });
}

submitTextBtn.addEventListener('click', () => {
  const txt = textarea.value.trim();
  if (!txt) { statusDiv.innerText = 'Type a dream first.'; return; }
  weaveTheDream(txt);
});

document.querySelectorAll('.sample').forEach(btn => {
  btn.addEventListener('click', () => {
    const dream = btn.getAttribute('data-dream');
    textarea.value = dream;
    weaveTheDream(dream);
  });
});

cancelBtn.addEventListener('click', () => {
  if (currentController) {
    currentController.abort();
    statusDiv.innerText = 'Cancelled.';
  }
});

function clientValidateTranscript(t) {
  if (t.length > 1200) return 'Dream too long (limit 1200 chars).';
  if (t.replace(/[^a-z]/gi,'').length < 8) return 'Dream too short or unintelligible.';
  return null;
}

async function weaveTheDream(transcript) {
  const err = clientValidateTranscript(transcript);
  if (err) { statusDiv.innerText = err; return; }
  dreamTitleEl.textContent = '';
  narrationEl.textContent = '';
  sceneCaption.textContent = '';
  // Stop any currently playing sounds before starting a new dream
  window.speechSynthesis.cancel();
  playAmbientSound(null); // Stop ambient sound

  setStatusSequence(['Analyzing transcript...','Generating blueprint...','Creating assets...']);
  currentController = new AbortController();
  try {
    const response = await fetch('/api/weave', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transcript }),
      signal: currentController.signal
    });
    if (!response.ok) throw new Error('Backend error');
    const result = await response.json();
    if (!validateBlueprint(result.blueprint)) throw new Error('Invalid blueprint');
    displayResult(result);
    if (result.timings) {
      console.log('[Dream Timings]', result.timings);
      statusDiv.innerText = `Done. Total ${result.timings.totalMs} ms (prompt ${result.timings.promptMs} / images ${result.timings.imageMs} / audio ${result.timings.audioMs})`;
    }
    statusDiv.innerText = 'Done.';
  } catch (err) {
    console.error(err);
    if (err.name === 'AbortError') return;
    statusDiv.innerText = 'Error weaving the dream.';
  }
}

function validateBlueprint(bp) {
  if (!bp || typeof bp !== 'object') return false;
  if (!Array.isArray(bp.scenes) || bp.scenes.length < 3) return false;
  return true;
}

function displayResult(result) {
  resultDiv.innerHTML = '';

  const placeholder = document.createElement('div');
  placeholder.className = 'placeholder';
  placeholder.textContent = 'Preparing dream visuals...';
  resultDiv.appendChild(placeholder);

  if (result.blueprint?.title) {
    dreamTitleEl.textContent = result.blueprint.title;
    console.log('[DISPLAY] Set title:', result.blueprint.title);
  }
  if (result.blueprint?.narrationScript) {
    const script = result.blueprint.narrationScript;
    narrationEl.textContent = script;
    console.log('[DISPLAY] Set narration, length:', script.length);
    
    // Play ambient sound based on mood
    playAmbientSound(result.blueprint?.mood);

    // Use Web Speech API for audio synthesis
    console.log('[AUDIO] Attempting to play narration with Web Speech API.');
    const utterance = new SpeechSynthesisUtterance(script);
    // Optional: configure voice, pitch, rate
    // const voices = window.speechSynthesis.getVoices();
    // utterance.voice = voices[0]; // Choose a specific voice
    utterance.onerror = (e) => console.error('[AUDIO] Web Speech API error:', e);
    window.speechSynthesis.speak(utterance);
  }

  // Handle images with better error handling
  if (Array.isArray(result.imageUrls) && result.imageUrls.length > 0) {
    console.log('[DISPLAY] Processing', result.imageUrls.length, 'images');
    
    const imageElements = [];
    let loaded = 0;
    let hasError = false;
    
    result.imageUrls.forEach((url, idx) => {
      console.log(`[DISPLAY] Loading image ${idx + 1}:`, url);
      
      const img = new Image();
      img.className = 'dream-image';
      img.src = url;
      
      img.onload = () => {
        console.log(`[DISPLAY] Image ${idx + 1} loaded successfully`);
        loaded++;
        if (loaded === result.imageUrls.length) {
          placeholder.remove();
          imageElements.forEach((el, i) => {
            if (i === 0) el.classList.add('active');
            resultDiv.appendChild(el);
          });
          console.log('[DISPLAY] All images loaded, starting cycle');
          cycleImages(imageElements, result.blueprint?.scenes || []);
        }
      };
      
      img.onerror = (e) => {
        console.error(`[DISPLAY] Image ${idx + 1} failed to load:`, url, e);
        loaded++;
        hasError = true;
        
        // Create a fallback element
        const fallback = document.createElement('div');
        fallback.className = 'dream-image image-error';
        fallback.textContent = `Scene ${idx + 1} - Image failed to load`;
        fallback.style.cssText = 'width: 800px; height: 450px; background: #4338ca; color: white; display: flex; align-items: center; justify-content: center; font-size: 18px;';
        imageElements[idx] = fallback;
        
        if (loaded === result.imageUrls.length) {
          placeholder.remove();
          imageElements.forEach((el, i) => {
            if (i === 0) el.classList.add('active');
            resultDiv.appendChild(el);
          });
          console.log('[DISPLAY] All images processed (some with errors), starting cycle');
          cycleImages(imageElements, result.blueprint?.scenes || []);
        }
      };
      
      img.alt = `Dream scene ${idx + 1}`;
      imageElements.push(img);
    });
    
    // Timeout fallback
    setTimeout(() => {
      if (loaded < result.imageUrls.length) {
        console.warn('[DISPLAY] Image loading timeout, displaying what we have');
        placeholder.remove();
        imageElements.forEach((el, i) => {
          if (el && (el.complete || el.className.includes('image-error'))) {
            if (i === 0) el.classList.add('active');
            resultDiv.appendChild(el);
          }
        });
        cycleImages(imageElements.filter(el => el), result.blueprint?.scenes || []);
      }
    }, 10000); // 10 second timeout
    
  } else {
    console.warn('[DISPLAY] No images to display');
    placeholder.textContent = 'No images available for this dream.';
  }
}

function cycleImages(images, scenes) {
  let index = 0;
  const updateCaption = () => {
    const scene = scenes[index];
    if (scene && scene.description) {
      sceneCaption.textContent = scene.description;
      sceneCaption.classList.add('visible');
    }
  };
  updateCaption();
  setInterval(() => {
    images[index].classList.remove('active');
    index = (index + 1) % images.length;
    images[index].classList.add('active');
    updateCaption();
  }, 4500);
}

function setStatusSequence(messages) {
  let i = 0;
  statusDiv.innerText = messages[i];
  const interval = setInterval(() => {
    i++;
    if (i >= messages.length) { clearInterval(interval); return; }
    statusDiv.innerText = messages[i];
  }, 1800);
}
