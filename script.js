
const URL_MODELO = "./tm-my-image-model/";

let model;
let webcam;
let activo = false;
let animationId;
let session = 0;

const gestos = {
    Piedra: {
        icon: "✊",
        color: "#38bdf8"
    },
    Papel: {
        icon: "✋",
        color: "#a78bfa"
    },
    Tijera: {
        icon: "✌️",
        color: "#2dd4bf"
    }
};

const container = document.getElementById("webcam-container");
const labels = document.getElementById("label-container");
const statusElement = document.getElementById("status");
const startButton = document.getElementById("start");
const stopButton = document.getElementById("stop");
const message = document.getElementById("message");

function crearResultados() {
    labels.innerHTML = "";

    Object.entries(gestos).forEach(([nombre, datos]) => {
        const elemento = document.createElement("div");

        elemento.className = "prediction";

        elemento.innerHTML = `
            <div class="prediction-header">
                <span>${datos.icon} ${nombre}</span>
                <strong id="percent-${nombre}"
                    style="color:${datos.color}">
                    0.0%
                </strong>
            </div>

            <div class="progress">
                <div class="progress-fill"
                    id="bar-${nombre}"
                    style="background:${datos.color}">
                </div>
            </div>
        `;

        labels.appendChild(elemento);
    });
}

crearResultados();

async function iniciar() {
    if (activo || startButton.disabled) return;

    startButton.disabled = true;
    message.textContent = "";
    statusElement.textContent = "Cargando...";

    const currentSession = ++session;

    try {
        if (!model) {
            model = await tmImage.load(
                URL_MODELO + "model.json",
                URL_MODELO + "metadata.json"
            );
        }

        webcam = new tmImage.Webcam(400, 400, true);

        await webcam.setup();
        await webcam.play();

        container.innerHTML = "";
        container.appendChild(webcam.canvas);

        activo = true;

        statusElement.textContent = "● En vivo";
        statusElement.classList.add("active");

        stopButton.disabled = false;

        loop(currentSession);

    } catch (error) {
        detener();

        message.textContent =
            "No se pudo iniciar la cámara o cargar el modelo.";

        console.error(error);
    }
}

async function loop(currentSession) {
    if (!activo || currentSession !== session) return;

    try {
        webcam.update();

        const predicciones = await model.predict(webcam.canvas);

        if (!activo || currentSession !== session) return;

        mostrarPredicciones(predicciones);

        animationId = requestAnimationFrame(
            () => loop(currentSession)
        );

    } catch (error) {
        if (currentSession !== session) return;

        detener();
        message.textContent = "Error durante la predicción.";
        console.error(error);
    }
}

function mostrarPredicciones(predicciones) {
    let mejor = predicciones[0];

    predicciones.forEach(prediccion => {
        const nombre = prediccion.className;
        const porcentaje = prediccion.probability * 100;

        const percent = document.getElementById(
            "percent-" + nombre
        );

        const bar = document.getElementById(
            "bar-" + nombre
        );

        if (percent && bar) {
            percent.textContent = porcentaje.toFixed(1) + "%";
            bar.style.width = porcentaje + "%";
        }

        if (prediccion.probability > mejor.probability) {
            mejor = prediccion;
        }
    });

    const gesto = gestos[mejor.className];

    if (!gesto) return;

    const confianza = mejor.probability * 100;

    document.getElementById("gesture-icon").textContent =
        gesto.icon;

    document.getElementById("gesture-name").textContent =
        mejor.className;

    document.getElementById("confidence").textContent =
        confianza.toFixed(1) + "% de confianza";

    document.getElementById("gesture-name").style.color =
        gesto.color;

    document.getElementById("confidence").style.color =
        gesto.color;

    document.getElementById("detection").style.borderColor =
        gesto.color;
}

function detener() {
    activo = false;
    session++;

    cancelAnimationFrame(animationId);

    if (webcam) {
        webcam.stop();
    }

    container.innerHTML = `
        <div id="placeholder">
            <span>📷</span>
            <p>Inicia la cámara para comenzar</p>
        </div>
    `;

    statusElement.textContent = "Inactiva";
    statusElement.classList.remove("active");

    startButton.disabled = false;
    stopButton.disabled = true;

    document.getElementById("gesture-icon").textContent = "👋";
    document.getElementById("gesture-name").textContent = "En espera";
    document.getElementById("gesture-name").style.color = "";
    document.getElementById("confidence").textContent = "Sin predicciones";
    document.getElementById("confidence").style.color = "";
    document.getElementById("detection").style.borderColor = "";

    crearResultados();
}
