// #region Variables

/** @type {HTMLCanvasElement} */
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");
const menu = document.getElementById("menu");
const deathScreen = document.getElementById("deathScreen");
const menuButton = document.getElementById("toMenu");
const file = document.getElementById("file");
const playButtons = document.querySelectorAll(".play");


let player;
let pipes;
let gameState = 0; //0: Menus 1:Waiting 2:Playing

const PIPE_INTERVAL = 300;
const PIPE_GAP = 300;
const PLAYER_SIZE = 75;
const PLAYER_OFFSET = 100;
// #endregion

// #region Loop stages

function updatePlayer() {
    if (player.velocity < 15) {
        player.velocity+=0.5;
    }
    player.y += player.velocity;
    ctx.fillRect(PLAYER_OFFSET, player.y, PLAYER_SIZE, PLAYER_SIZE);
}

function updatePipes() {
    if (pipes[0].x <= (pipes[0].width * -1)) {
        pipes.splice(0, 1)
    }
    if (pipes.at(-1).x < (canvas.width - (PIPE_INTERVAL + pipes.at(-1).width / 2))) {
        newPipe();
    }
    for (pipe of pipes) {
        pipe.x -= 2;

        const startX = pipe.x - pipe.width;
        ctx.fillRect(startX, 0, pipe.width, pipe.center - PIPE_GAP / 2);
        const bottomY = pipe.center + PIPE_GAP / 2;
        ctx.fillRect(startX, bottomY, pipe.width, canvas.height - bottomY);
    }
}

function checkDeath() {
    const playerRightX = PLAYER_OFFSET + PLAYER_SIZE;
    const playerLeftX = PLAYER_OFFSET;
    const playerTopY = player.y;
    const playerBottomY = player.y - PLAYER_SIZE;
    const pipeTopY = pipes[0].center - PIPE_GAP / 2;
    const pipeBottomY = canvas.height - pipes[0].width + PIPE_GAP / 2;
    const pipeRightX = pipes[0].x;
    const pipeLeftX = pipes[0].x - pipes[0].width;

    if (playerLeftX < pipeRightX && playerRightX > pipeLeftX) {
        if(playerTopY < pipeTopY || playerBottomY > pipeBottomY) {
            die()
        }
    }
}

// #endregion

// #region Game helpers


function newPipe() {
    const newPipeWidth = 200;
    const minCenter = PIPE_GAP / 2 + 40;
    const maxCenter = canvas.height - PIPE_GAP / 2 - 40;
    const newPipeCenter = Math.floor(Math.random() * (maxCenter - minCenter + 1)) + minCenter;
    const newPipe = {x:canvas.width+newPipeWidth, center: newPipeCenter, width:newPipeWidth}
    pipes.push(newPipe);
}

function jump() {
    player.velocity = -10;
}

// #endregion
// #region States

function toMenu() {
    deathScreen.hidden = true;
    menu.hidden = false;
    gameState = 0;
}

function switchToGame() {
    menu.hidden = true
    deathScreen.hidden = true
    canvas.hidden = false
    gameState = 1;
    resetGameData();
    updatePlayer();
}

function start() {
    gameState = 2;
    newPipe();
    file.play();
}

function die() {
    gameState = 0;
    resetGameData();
    canvas.hidden = true;
    deathScreen.hidden = false;
}

function resetGameData() {
    player = { y:389.5, velocity:10};
    pipes = [];
    ctx.clearRect(0, 0, canvas.width, canvas.height);
}

function loop() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    updatePipes();
    updatePlayer();
    //updateScore();
    checkDeath(); // Decrease score by 1 since we need to run score in last and score will have been updated

    if (gameState === 2) {
        requestAnimationFrame(loop);
    }
}

// #endregion

// #region Listeners

window.addEventListener('keydown', event => {
    if (gameState) {
        if (gameState === 1) {
            start();
            loop();
        }
        if (event.key === " ") {
            event.preventDefault();
            jump();
        }
    }
});

for (button of playButtons) {
    button.addEventListener("click", () => {
        switchToGame()
    });
}

menuButton.addEventListener("click", () => {
    toMenu()
});

file.addEventListener("change", () => {
    if (!file.files.length) return;
    audio.src = URL.createObjectURL(file.files[0]);
});

// #endregion

// #region Other code

canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

// #endregion