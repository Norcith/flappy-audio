/*
Please don't cheat ! You won't get a reward for it !
I trust you :D
*/


// #region Variables

const firebaseConfig = {
  apiKey: "AIzaSyBlDX6mySy7hGlJMQWhvOWB8p9h2OxqUcY",
  authDomain: "flappy-audio.firebaseapp.com",
  databaseURL: "https://flappy-audio-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "flappy-audio",
  storageBucket: "flappy-audio.firebasestorage.app",
  messagingSenderId: "5901153512",
  appId: "1:5901153512:web:da2c104b83ad0e6da7055d"
};
firebase.initializeApp(firebaseConfig);
const notebook = firebase.database().ref("leaderboard");
const topFiveQuery = notebook.orderByChild("score").limitToLast(5);
/** @type {HTMLCanvasElement} */
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const menu = document.getElementById("menu");
const numbers = document.querySelectorAll(".number");
const file = document.getElementById("file");
const audio = document.getElementById("audio");
const darkMode = document.getElementById("darkmode");
const deathScreen = document.getElementById("deathScreen");
const menuButton = document.getElementById("toMenu");
const playButtons = document.querySelectorAll(".play");
const fileNotifier = document.getElementById("fileNotifier");

const rankCard = document.getElementById("rankCard");
const rankCardRank = document.getElementById("rankCardRank");
const rankCardPoints = document.getElementById("rankCardPoints");
const rankCardAuthor = document.getElementById("rankCardAuthor");
const rankCardMessageContainer = document.getElementById("rankCardMessageContainer");
const rankCardMessage = document.getElementById("rankCardMessage");
const rankCardAudio = document.getElementById("rankCardAudio");
const buttonRankCardClose = document.getElementById("rankCardClose");

const scoreCounter = document.getElementById("score");
const bestscoreLabel = document.getElementById("bestscoreLabel");
const bestScore = document.getElementById("bestscore");
const bestScoreNotification = document.getElementById("bestScoreNotification");
const leaderboardNotification = document.getElementById("leaderboardNotification");
const leaderboardRequirement = document.getElementById("leaderboardRequirement");
const leaderboardScore = document.getElementById("leaderboardScore");
const buttonEditCard = document.getElementById("editCard");

const cardCreator = document.getElementById("cardCreator");
const form = document.getElementById("form");
const nameInput = document.getElementById("nameInput");
const messageInput = document.getElementById("messageInput");
const songInput = document.getElementById("songInput");
const submitButton = document.getElementById("submit");

let audioName;
let preventSpaceBar;
let audioSource;
let primaryColor;
let secondaryColor;
let playerColor;
let playerHaloColor;
let audioCtx;
let analyzer;
let data;
let player;
let pipes;
let score;
let scrollSpeed;
let loopId;
let slice = 0;
let normalizedData = [];
let leaderboardEntries
let rollingMax = 100;
let gameState = 0; //0: Menus 1:Waiting 2:Playing

const LEADERBOARD_SPEED = 25;
const TEXT_SIZE = 200;
const SLICE_COUNT = 1024; // Must be power of 2
const PIPE_INTERVAL = 300;
const PIPE_GAP = 300;
const PIPE_WIDTH = 200;
const PLAYER_SIZE = 75;
const PLAYER_OFFSET = 100;
const PLAYER_SLICE = 5;
const BANDS = [
  [1, 3],   // Sub-bass
  [3, 6],   // Bass
  [6, 11],  // Low-mids
  [11, 19],   // Mids
  [19, 32],   // Upper-mids
  [32, 55],   // Presence
  [55, 95],   // Brilliance
  [95, 160],  // High treble
  [160, 260]  // Air / Sparkle
];


// #endregion

// #region Loop stages

let lastTime = performance.now();

function updatePlayer(timeScale) {
  if (player.velocity < 15) {
        player.velocity += 0.5 * timeScale;
  }
    player.y += player.velocity * timeScale;
}


function drawPlayer() {
  ctx.fillStyle = playerColor;
  ctx.fillRect(PLAYER_OFFSET, player.y, PLAYER_SIZE, PLAYER_SIZE);
  ctx.fillStyle = primaryColor;
}


function drawPlayerAudio() {
  const normalized = normalizedData[PLAYER_SLICE]*30;
  ctx.fillStyle = playerHaloColor;
  ctx.fillRect(PLAYER_OFFSET-normalized/2, player.y-normalized/2, PLAYER_SIZE+normalized, PLAYER_SIZE+normalized);   
  ctx.fillStyle = secondaryColor;
}


function updatePipes(timeScale) {
    for (const pipe of pipes) {
        pipe.x -= scrollSpeed * timeScale;
        scrollSpeed += 0.00075 * timeScale;
  }
  if (pipes[0].x <= (PIPE_WIDTH * -1)) {
    pipes.splice(0, 1);
  }
  const threshold = Math.max(0, canvas.width - (PIPE_INTERVAL + PIPE_WIDTH / 2) - scrollSpeed * 75);
  if (pipes.at(-1).x < threshold) {
    newPipe();
  }
}  


function drawPipes() {
  for (pipe of pipes) {
    
    const startX = pipe.x - PIPE_WIDTH;
    ctx.fillRect(startX, 0, PIPE_WIDTH, pipe.center - PIPE_GAP / 2);
    const bottomY = pipe.center + PIPE_GAP / 2;
    ctx.fillRect(startX, bottomY, PIPE_WIDTH, canvas.height - bottomY);
  }  
}  


function drawPipesAudio() {
  for (pipe of pipes) {
    const startX = pipe.x - PIPE_WIDTH;
    const bottomY = pipe.center + PIPE_GAP / 2;
    ctx.fillStyle = `hsl(${255-normalizedData[pipe.slice_]/10},100%,60%)`;
    ctx.fillRect(startX+10, 0, PIPE_WIDTH, pipe.center - PIPE_GAP / 2 +10);
    ctx.fillRect(startX+10, bottomY-10, PIPE_WIDTH, canvas.height - bottomY+10);
    
    ctx.fillStyle = secondaryColor;
  }
}  


function checkDeath() {
  const playerRightX = PLAYER_OFFSET + PLAYER_SIZE;
  const playerLeftX = PLAYER_OFFSET;
  const playerTopY = player.y;
  const playerBottomY = player.y - PLAYER_SIZE;
  const pipeTopY = pipes[0].center - PIPE_GAP / 2;
  const pipeBottomY = pipes[0].center;
  const pipeRightX = pipes[0].x;
  const pipeLeftX = pipes[0].x - PIPE_WIDTH;

  if (playerBottomY+PLAYER_SIZE*2 > canvas.height || playerTopY < 0) { // Hacky solution bc I'm too lazy to fix the intercrossing boxes if I changed playerBottomY
    die();
  }

  if (
    playerLeftX < pipeRightX &&
    playerRightX > pipeLeftX &&
    (
      playerTopY < pipeTopY ||
      playerBottomY > pipeBottomY
    )
  ) {
    die();
  }
}
  

function updateScore() {
  if (
    (PLAYER_OFFSET + PLAYER_SIZE / 2) >= (pipes[0].x - PIPE_WIDTH / 2) && 
    !pipes[0].hasBeenScored
  ) {
    score++;
    pipes[0].hasBeenScored = true;
  }
}


function drawScore() {
  ctx.font = `${TEXT_SIZE}px Geologica`;
  ctx.textAlign = "center"
  ctx.fillStyle=primaryColor;
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillText(score, canvas.width/2, TEXT_SIZE)
  ctx.fillStyle=secondaryColor;
  ctx.globalCompositeOperation = "destination-over";
  ctx.fillText(score, canvas.width/2, TEXT_SIZE)
  ctx.globalCompositeOperation = "source-over";
}


function audioMagic() {
  analyzer.getByteFrequencyData(data);

  normalizedData = BANDS.map(([start, end], index) => {
    const slice = data.slice(start, end);
    const avg = slice.reduce((sum, val) => sum + val, 0) / slice.length;

    // Gentle high-end tilt: boosts bar 1 by 1.0x up to ~1.5x for bar 9
    const freqBoost = 1 + (index * 0.06);

    // Only normalize the first item (against 200); keep raw boosted average for the rest
    const value = index === PLAYER_SLICE ? Math.min(1, (avg * freqBoost) / 200) : avg * freqBoost;

    // Apply power curve for crisp variation (removed * 4 scaling)
    return Math.pow(value, 1.5);
  });
}


// #endregion

// #region Helpers


function randomSlice() {
  return Math.floor(Math.random() * SLICE_COUNT);
}


function newPipe() {
  slice++;
  if(slice === PLAYER_SLICE) {
    slice++;
  }
  if (slice >= normalizedData.length) {
    slice = 0;
  }
  const minCenter = PIPE_GAP / 2 + 40;
  const maxCenter = canvas.height - PIPE_GAP / 2 - 40;
  const newPipeCenter = Math.floor(Math.random() * (maxCenter - minCenter + 1)) + minCenter;
  const newPipe = {
    x:canvas.width+PIPE_WIDTH,
    center: newPipeCenter,
    slice_:slice,
    hasBeenScored: false,
  };

  pipes.push(newPipe);
}


function jump() {
  player.velocity = -10;
}


function initVisualizer() {
  if (!audioCtx) {
    audioCtx = new AudioContext();

    const source = audioCtx.createMediaElementSource(audio);
    analyzer = audioCtx.createAnalyser();

    source.connect(analyzer);
    analyzer.connect(audioCtx.destination);

    analyzer.fftSize = SLICE_COUNT;
    analyzer.minDecibels = -90;
    analyzer.maxDecibels = -10;
    analyzer.smoothingTimeConstant = 0.75;
    
    data = new Uint8Array(analyzer.frequencyBinCount);
  }
  
  audioCtx.resume();
}

async function uploadObjectUrlToCloudinary(objectUrl, cloudName, uploadPreset) {
  const blobResponse = await fetch(objectUrl);
  const blob = await blobResponse.blob();

  const formData = new FormData();
  formData.append('file', blob);
  formData.append('upload_preset', uploadPreset);
  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/video/upload`,
    {
      method: 'POST',
      body: formData,
    }
  );

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error?.message || 'Cloudinary upload failed');
  }

  return response.json();
}


// #endregion
// #region States

function toMenu() {
  canvas.style.display = "none";
  deathScreen.close();
  menu.style.display = "block";
  for (number of numbers) {
    randomPos(number)
  }
  gameState = 0;
}


function switchToGame() {
  menu.style.display = "none";
  deathScreen.close();
  canvas.style.display = "block";
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  gameState = 1;
  resetGameData();
  if (darkMode.checked) {
    primaryColor = "#000000";
    secondaryColor = "#fcfcfc";
    playerColor = "#ffffff";
    playerHaloColor = "#b7b7b7";
  } else {
    primaryColor = "#ffffff";
    secondaryColor = "#000000";
    playerColor = secondaryColor
    playerHaloColor = "rgba(80, 80, 80, 0.5)";
  }
  ctx.font = "50px Geologica";
  ctx.textAlign = "center"
  ctx.fillStyle=primaryColor;
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillText("Press space or click to start", canvas.width/2, TEXT_SIZE)
  ctx.fillStyle=secondaryColor;
  ctx.globalCompositeOperation = "destination-over";
  ctx.fillText("Press space or click to start", canvas.width/2, TEXT_SIZE)
  ctx.globalCompositeOperation = "source-over";
  drawPlayer();
}


function start() {
  audio.play();
  initVisualizer();
  newPipe();
  gameState = 2;
}


function die() {
  preventSpaceBar = true
  gameState = 0;
  audio.pause();
  audio.currentTime = 0;
  deathScreen.showModal();
  scoreCounter.textContent = score; 
  bestScoreNumber = localStorage.getItem("bestScore");
  if (bestScoreNumber === null) {
    bestScoreNumber = 0;
  }
  const leaderboardWorst = leaderboardEntries.at(-1).score
  if (score > leaderboardWorst) {
    localStorage.setItem("bestScore", score);
    bestscoreLabel.style.display = "none";
    bestScoreNotification.style.display = "none";
    leaderboardNotification.style.display = "block";
    leaderboardRequirement.style.display = "none";
    
  } else if (score > bestScoreNumber) {
    localStorage.setItem("bestScore", score);
    bestscoreLabel.style.display = "none";
    leaderboardNotification.style.display = "none";
    bestScoreNotification.style.display = "block";
    leaderboardRequirement.style.display = "block";
    leaderboardScore.innerText = leaderboardWorst - score + 1
    
  } else {
    bestScoreNotification.style.display = "none";
    leaderboardNotification.style.display = "none";
    bestscoreLabel.style.display = "block";
    bestScore.innerText = bestScoreNumber
    leaderboardRequirement.style.display = "block";
    leaderboardScore.innerText = leaderboardWorst - score + 1
  }
}


function resetGameData() {
  player = { y:400, velocity:10};
  pipes = [];
  scrollSpeed = 4
  score = 0;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
}




function loop(currentTime) {
    const dt = Math.min((currentTime - lastTime) / 1000, 0.1);
    lastTime = currentTime;
    const timeScale = dt * 60;

    updatePlayer(timeScale);
  updatePipes(timeScale);
  updateScore();
  checkDeath();

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  audioMagic();  // I don't understand anything
  drawPlayerAudio();
  drawPipesAudio();
  drawPipes();
  drawPlayer();
  drawScore();

  if (gameState === 2) {
        requestAnimationFrame(loop);
  }
}


function tryStart() {
  if (gameState === 1) {
    start();
            lastTime = performance.now();
        requestAnimationFrame(loop);
  }
}


// #endregion

// #region Listeners


topFiveQuery.on("value", function (snapshot) {
leaderboardEntries = [];

  snapshot.forEach(function (childSnapshot) {
    leaderboardEntries.push({
      ...childSnapshot.val()
    });
  });
  
  leaderboardEntries.reverse();
  console.log(leaderboardEntries)
});


window.addEventListener('keydown', event => {
  if (event.key === " " && preventSpaceBar) {
    event.preventDefault();
  }
  if (gameState) {
    tryStart();
    if (event.key === " ") {
      if (event.repeat) { return }
      event.preventDefault();
      jump();
    }
  }
});

canvas.addEventListener("click", () => {
  tryStart();
  jump();
});


for (button of playButtons) {
  button.addEventListener("click", () => {
    switchToGame();
  });
}


menuButton.addEventListener("click", () => {
  toMenu();
});


file.addEventListener("change", () => {
  if (!file.files.length) {return};

  if (file.files[0].size > 100000000) {
    fileNotifier.innerText = "File can not exceed 100MB";
    fileNotifier.style.color = "red";
    setTimeout(function(){
      window.location.reload();
    }, 2000);
  }

  audioSource = URL.createObjectURL(file.files[0]);
  audioName = file.files[0].name;
  audio.src = audioSource;
});

audio.addEventListener("loadedmetadata", () => {
  if (audio.duration < 5) {
    fileNotifier.innerText = "File must be at least 5s long";
    fileNotifier.style.color = "red";
    setTimeout(function(){
      window.location.reload();
    }, 2000);
  }
});

darkMode.addEventListener("change", () => {
  if (darkMode.checked) {
    document.body.classList.add("dark");
  }
  else {
    document.body.classList.remove("dark");
  }
});


document.addEventListener("DOMContentLoaded", () => {
  darkMode.checked = false 
});


buttonRankCardClose.addEventListener("click", () => {
  closeRankCard();
});


buttonEditCard.addEventListener("click", () => {
  deathScreen.close();
  preventSpaceBar = false;
  const storedName = localStorage.getItem("name");
  if (storedName) {
    nameInput.innerText = storedName;
  }
  cardCreator.showModal();
});

submitButton.addEventListener("click", (e) => {
  e.preventDefault();
  submitCardCreator();
  toMenu();
});

for (const number of numbers) {
  number.addEventListener("transitionend", (e) => {
    if (e.propertyName === "transform") {
      randomPos(number);
    }
  });

  number.addEventListener("click", () => {
    showRankCard(number.id.charAt(1))
  });

  const parent = number.parentElement;
  const maxX = parent.clientWidth - number.offsetWidth;
  const maxY = parent.clientHeight - number.offsetHeight;

  number.style.left = "0px";
  number.style.top = "0px";

  const startX = Math.random() * maxX;
  const startY = Math.random() * maxY;

  number.currentX = startX;
  number.currentY = startY;
  number.style.transform = `translate(${startX}px, ${startY}px)`;

  number.setAttribute("lastAxis", Math.random() > 0.5 ? "x" : "y")

  requestAnimationFrame(() => {
    randomPos(number);
  });
}


// #endregion

// #region Leaderboard

// I did this whole thing on codepen and forgot abt hackatime sob
function randomPos(number) {
  const parent = number.parentElement;
  const maxX = parent.clientWidth - number.offsetWidth;
  const maxY = parent.clientHeight - number.offsetHeight;

  const prevX = number.currentX ?? 0;
  const prevY = number.currentY ?? 0;

  let nextX;
  let nextY;

  if (number.getAttribute("lastAxis") === "x") {
    number.setAttribute("lastAxis", "y")
    nextX = Math.random() * maxX;
    nextY = Math.random() > 0.5 ? 0 : maxY;
  } else {
    number.setAttribute("lastAxis", "x")
    nextY = Math.random() * maxY;
    nextX = Math.random() > 0.5 ? 0 : maxX;
  }

  const distance = Math.hypot(nextX - prevX, nextY - prevY);
  
  const duration = Math.max(distance / LEADERBOARD_SPEED, 0.05);

  number.currentX = nextX;
  number.currentY = nextY;

  number.style.transition = `transform ${duration}s linear, color 300ms ease`;
  number.style.transform = `translate(${nextX}px, ${nextY}px)`;
}


function showRankCard(card) {  
  const cardData = leaderboardEntries[Number(card)-1];
  rankCard.showModal();
  rankCardRank.innerText = card;
  rankCardPoints.innerText = cardData.score;
  if (cardData.name) {
    rankCardAuthor.innerText = cardData.name;
  }
  if (cardData.message) {
    rankCardMessageContainer.style.display = "block";
    rankCardMessage.innerText = cardData.message;
  }
  console.log(cardData)
  if (cardData.audio) {
    rankCardAudio.src = (cardData.audio === "default") ? "assets/default.mp3" : cardData.audio;
    rankCardAudio.play()
  }
}


function closeRankCard() {
  rankCardMessageContainer.style.display = "none";
  rankCardAuthor.innerText = "anonymous";
  rankCard.close();
  rankCardAudio.pause();
  rankCardAudio.currentTime = 0; 
}


function submitCardCreator() {
  cardCreator.close();
  const userMessage = messageInput.value.trim();
  messageInput.innerText = "";
  localStorage.setItem("name", nameInput.value.trim());
  let songUrl = "";
  console.log(audioName);
  (async () => {
    if (songInput.checked) {
      if (!file.files.length) { 
        songUrl = "default";
      } else {
        try {
          const result = await uploadObjectUrlToCloudinary(
            audioSource,
            'xwxna63p',
            'unsigned_1'
          );
          songUrl = result.secure_url;
        } catch (error) {
          console.error('Upload error:', error);
        }
      }
    }
    notebook.push({
      score: score,
      name: nameInput.value.trim(),
      message: userMessage,
      audio: songUrl,
    });
  })();
}


// #endregion