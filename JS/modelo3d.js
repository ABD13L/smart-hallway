
// Librerias ---

import * as THREE from 'three';

import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

import { OrbitControls } from 'three/addons/controls/OrbitControls.js';


// Variables globales ---------------------------

let escena;
let camara;
let renderizador;
let controles;

let modelo;
let personaje;
let recorridoProfesor;
let animacionProfesor;
const mezcladoresEstudiantes = [];

const desplazamientoProfesor = new THREE.Vector3();
const giroProfesor = new THREE.Quaternion();
const ejeVertical = new THREE.Vector3(0, 1, 0);

let luminarias = {};
let sensoresPIR = {};

let reloj = new THREE.Clock();

// Un ciclo del profesor en Blender, sincronizado con 1,094 unidades de desplazamiento.
const fpsBlender = 24;
const inicioCiclo = 394 / fpsBlender;
const duracionCiclo = (424 - 394) / fpsBlender;
const distanciaCiclo = 1.094;
const velocidadMovimiento = distanciaCiclo / duracionCiclo;
const margenLateral = 0.45;

// Fotogramas del estudio en Blender, antes de que los estudiantes cambien de zona.
const animacionesEstudiantes = [
    { personaje: 'CH22', clips: ['CH22 · Tecleo sobre el teclado', 'Mesh.009Action'], inicio: 468, fin: 676 },
    { personaje: 'CH06', clips: ['CH06 · Marca el ritmo con la cabeza', 'CH06 · Cierra los ojos durante el plano de estudio'], inicio: 476, fin: 689 },
    { personaje: 'CH21', clips: ['Estudiante · Duda frente al teclado y elige', 'Mesh.016Action'], inicio: 667, fin: 829 },
    { personaje: 'Remy', clips: ['Estudiante · Observa desde un lado', 'BodyAction'], inicio: 701, fin: 794 }
];

let teclas = {
    w: false,
    a: false,
    s: false,
    d: false
};


// Configuracion del sistema --------------------

const tiempoApagado = 4000;

const distanciaDeteccion = 3.0;

const intensidadLuminaria = 1.5;

const intensidadLuz = 7;


// Distribucion de zonas de iluminacion ----------

const zonasIluminacion = {

    'PIR_·_Arco_de_entrada': [
        'Plafón_de_la_extensión_de_entrada'
    ],

    'PIR_·_Entrada_y_baños': [
        'Plafón_del_pasillo_01',
        'Plafón_del_pasillo_02'
    ],

    'PIR_·_Paso_hacia_los_baños': [
        'Plafón_del_pasillo_02'
    ],

    'PIR_·_Tramo_central': [
        'Plafón_del_pasillo_02',
        'Plafón_del_pasillo_03',
        'Plafón_del_pasillo_04'
    ],

    'PIR_·_Cruces': [
        'Plafón_del_pasillo_04',
        'Plafón_del_pasillo_05',
        'Plafón_del_pasillo_06'
    ],

    'PIR_·_Mirador': [
        'Plafón_del_pasillo_06',
        'Plafón_del_pasillo_07',
        'Plafón_del_pasillo_08',
        'Plafón_del_pasillo_09'
    ],

    'PIR_·_Estudio': [
        'Plafón_del_ramal_01',
        'Plafón_del_ramal_02'
    ],

    'PIR_·_Recepción': [
        'Plafón_del_ramal_03',
        'Plafón_del_ramal_04'
    ],

    'PIR_·_Ramal_de_los_estudiantes': [
        'Plafón_del_ramal_01',
        'Plafón_del_ramal_02',
        'Plafón_del_retorno_01'
    ],

    'PIR_·_Acceso_a_recepción': [
        'Plafón_del_ramal_03',
        'Plafón_del_ramal_04'
    ],

    'PIR_·_Columna_del_elevador': [
        'Plafón_del_pasillo_07',
        'Plafón_del_pasillo_08'
    ],

    'PIR_·_Junto_a_la_ventana_curva': [
        'Plafón_del_pasillo_08',
        'Plafón_del_pasillo_09'
    ]

};


// Inicializar escenario ------------------------

function iniciarEscena() {

    const contenedor = document.getElementById('escena-3d');

    const estadoCarga = document.getElementById('estado-carga');

    if (!contenedor) {

        console.error('No se encontro el contenedor de la escena 3D.');

        return;

    }


    // Configuracion de la escena ---

    escena = new THREE.Scene();

    escena.background = new THREE.Color(0x292820);


    // Configuracion de la camara ---

    camara = new THREE.PerspectiveCamera(

        60,

        contenedor.clientWidth / contenedor.clientHeight,

        0.1,

        1000

    );

    camara.position.set(10, 12, 12);


    // Configuracion del renderizador ---

    renderizador = new THREE.WebGLRenderer({

        antialias: true

    });

    renderizador.setSize(

        contenedor.clientWidth,

        contenedor.clientHeight

    );

    renderizador.setPixelRatio(

        Math.min(window.devicePixelRatio, 2)

    );

    renderizador.shadowMap.enabled = true;

    renderizador.outputColorSpace = THREE.SRGBColorSpace;

    renderizador.toneMapping = THREE.ACESFilmicToneMapping;

    renderizador.toneMappingExposure = 1.2;

    contenedor.appendChild(renderizador.domElement);


    // Iluminacion general --------------------

    const luzAmbiente = new THREE.AmbientLight(

        0xffffff,

        1.5

    );

    escena.add(luzAmbiente);


    const luzDireccional = new THREE.DirectionalLight(

        0xffffff,

        2

    );

    luzDireccional.position.set(10, 15, 10);

    escena.add(luzDireccional);


    // Controles de la camara -----------------

    controles = new OrbitControls(

        camara,

        renderizador.domElement

    );

    controles.enableDamping = true;

    controles.dampingFactor = 0.05;

    controles.target.set(0, 1, -14);

    controles.update();


    // Eventos del teclado --------------------

    window.addEventListener('keydown', presionarTecla);

    window.addEventListener('keyup', soltarTecla);
    window.addEventListener('blur', () => {
        for (const tecla of Object.keys(teclas)) {
            teclas[tecla] = false;
        }
    });


    // Redimensionar escenario ----------------

    window.addEventListener('resize', redimensionarEscena);


    cargarModelo(estadoCarga);

}


// Cargar modelo 3D -----------------------------

async function cargarModelo(estadoCarga) {
    const archivoModelo = typeof DecompressionStream === 'function'
        ? 'SmartHallway_Web.glb.gz'
        : 'SmartHallway_Web.glb';
    const url = new URL(`../MODELOS/${archivoModelo}`, import.meta.url);
    const archivo = new THREE.FileLoader().setResponseType('arraybuffer');

    try {
        const descarga = await archivo.loadAsync(url.href, (progreso) => {
            if (estadoCarga && progreso.total > 0) {
                const porcentaje = Math.min(100, Math.floor(progreso.loaded / progreso.total * 100));
                const mensaje = `Descargando modelo 3D… ${porcentaje} %`;
                if (estadoCarga.textContent !== mensaje) estadoCarga.textContent = mensaje;
            }
        });

        if (estadoCarga) estadoCarga.textContent = 'Preparando la escena 3D…';

        // El servidor puede entregar el archivo gzip como tal o descomprimirlo en tránsito.
        const firma = new Uint8Array(descarga, 0, 2);
        let datos = descarga;
        if (firma[0] === 0x1f && firma[1] === 0x8b) {
            const flujo = new Blob([descarga]).stream().pipeThrough(new DecompressionStream('gzip'));
            datos = await new Response(flujo).arrayBuffer();
        }

        const gltf = await new GLTFLoader().parseAsync(datos, new URL('.', url).href);

        console.log('¡Modelo cargado correctamente!');

        modelo = gltf.scene;

        // Los rayos volumétricos de Blender se ven como mallas sólidas en el visor web.
        for (const paño of ['03', '05', '07']) {
            const rayo = modelo.getObjectByName(`Rayo_solar_·_paño_superior_${paño}`);
            if (rayo) rayo.visible = false;
        }

        escena.add(modelo);


        // Identificar personaje ----------------

        personaje = modelo.getObjectByName(

            'Profesor_CHR31_·_desplazamiento'

        );

        console.log('Personaje encontrado:', personaje);


        if (personaje) {
            prepararProfesor(gltf.animations);
        } else {
            console.error('No se encontro el personaje.');
        }


        prepararEstudiantes(gltf.animations);

        // Identificar elementos del sistema ----

        identificarLuminarias();

        identificarSensores();


        // Ajustar camara al modelo --------------

        const caja = new THREE.Box3().setFromObject(modelo);

        const centro = caja.getCenter(new THREE.Vector3());

        const tamano = caja.getSize(new THREE.Vector3());

        const mayorDimension = Math.max(

            tamano.x,

            tamano.y,

            tamano.z

        );

        const distanciaCamara = mayorDimension * 0.8;

        if (recorridoProfesor) {
            // Encuadrar al profesor desde dentro del pasillo.
            controles.target.copy(personaje.position).add(new THREE.Vector3(0, 1.05, -0.6));
            camara.position.copy(personaje.position).add(new THREE.Vector3(0.48, 1.56, 2.25));
        } else {
            controles.target.copy(centro);
            camara.position.set(
                centro.x + distanciaCamara * 0.8,
                centro.y + distanciaCamara * 0.65,
                centro.z + distanciaCamara * 0.8
            );
        }

        camara.near = 0.1;

        camara.far = mayorDimension * 10;

        camara.updateProjectionMatrix();

        controles.update();


        // Ocultar mensaje de carga -------------

        if (estadoCarga) {

            estadoCarga.style.display = 'none';

        }

        console.log('Sistema de SmartHallway preparado.');

        animar();
    } catch (error) {
        console.error('Error al cargar el modelo:', error);
        if (estadoCarga) {
            estadoCarga.style.display = '';
            estadoCarga.textContent = 'No se pudo cargar la escena 3D. Recarga la página para volver a intentarlo.';
        }
    }
}


// Identificar luminarias -----------------------

function identificarLuminarias() {

    modelo.traverse(function (objeto) {

        const coincidencia = objeto.name.match(

            /^(Plafón_de_la_extensión_de_entrada|Plafón_del_(?:pasillo|ramal|retorno)_\d{2})/

        );

        if (!coincidencia) return;

        const nombreLuminaria = coincidencia[1];

        if (!luminarias[nombreLuminaria]) {

            luminarias[nombreLuminaria] = {

                piezas: [],

                luz: null,

                encendida: false

            };

        }

        luminarias[nombreLuminaria].piezas.push(objeto);

    });


    // Preparar materiales y luces --------------

    Object.keys(luminarias).forEach(function (nombre) {

        const luminaria = luminarias[nombre];

        let posicionLuz = new THREE.Vector3();

        let difusorEncontrado = false;


        luminaria.piezas.forEach(function (pieza) {

            // Clonar materiales ----------------

            if (Array.isArray(pieza.material)) {

                pieza.material = pieza.material.map(function (material) {

                    return prepararMaterial(material);

                });

            } else {

                pieza.material = prepararMaterial(pieza.material);

            }


            // Obtener posicion del difusor -----

            if (

                pieza.name.includes('difusor') &&

                !difusorEncontrado

            ) {

                pieza.getWorldPosition(posicionLuz);

                difusorEncontrado = true;

            }

        });


        // Crear luz puntual por plafon ---------

        const luz = new THREE.PointLight(

            0xffe6b3,

            0,

            6,

            2

        );

        luz.position.copy(posicionLuz);

        luz.position.y -= 0.3;

        escena.add(luz);

        luminaria.luz = luz;

    });


    console.log(

        'Luminarias identificadas:',

        Object.keys(luminarias).length,

        luminarias

    );

}


// Preparar materiales --------------------------

function prepararMaterial(material) {

    const materialNuevo = material.clone();

    if (materialNuevo.emissive) {

        materialNuevo.emissive.set(0x000000);

        materialNuevo.emissiveIntensity = 0;

    }

    return materialNuevo;

}


// Cambiar estado de luminaria ------------------

function cambiarEstadoLuminaria(nombre, encendida) {

    const luminaria = luminarias[nombre];

    if (!luminaria) return;

    if (luminaria.encendida === encendida) return;

    luminaria.encendida = encendida;


    // Controlar materiales -------------------

    luminaria.piezas.forEach(function (pieza) {

        const materiales = Array.isArray(pieza.material)

            ? pieza.material

            : [pieza.material];


        materiales.forEach(function (material) {

            if (material.emissive) {

                material.emissive.set(

                    encendida ? 0xffe6b3 : 0x000000

                );

                material.emissiveIntensity = encendida

                    ? intensidadLuminaria

                    : 0;

            }

        });

    });


    // Controlar luz puntual ------------------

    if (luminaria.luz) {

        luminaria.luz.intensity = encendida

            ? intensidadLuz

            : 0;

    }

    console.log(

        nombre,

        encendida ? 'ENCENDIDA' : 'APAGADA'

    );

}


// Identificar sensores PIR ---------------------

function identificarSensores() {

    modelo.traverse(function (objeto) {

        if (

            objeto.type === 'Object3D' &&

            objeto.name.startsWith('PIR_') &&

            !objeto.name.includes('Lectura_de_luz_ambiente')

        ) {

            const posicion = new THREE.Vector3();

            objeto.getWorldPosition(posicion);

            sensoresPIR[objeto.name] = {

                posicion: posicion,

                ultimoMovimiento: 0

            };

        }

    });


    console.log(

        'Sensores PIR identificados:',

        Object.keys(sensoresPIR).length,

        sensoresPIR

    );

}


// Sistema de deteccion de movimiento -----------

function actualizarIluminacion() {

    if (!personaje) return;

    const posicionPersonaje = new THREE.Vector3();

    personaje.getWorldPosition(posicionPersonaje);

    const tiempoActual = performance.now();


    // Detectar proximidad a sensores ---------

    Object.keys(sensoresPIR).forEach(function (nombreSensor) {

        const sensor = sensoresPIR[nombreSensor];

        const distancia = Math.hypot(

            posicionPersonaje.x - sensor.posicion.x,

            posicionPersonaje.z - sensor.posicion.z

        );

        if (distancia <= distanciaDeteccion) {

            sensor.ultimoMovimiento = tiempoActual;

        }

    });


    // Determinar luminarias activas ----------

    const estados = {};


    Object.keys(luminarias).forEach(function (nombre) {

        estados[nombre] = false;

    });


    Object.keys(zonasIluminacion).forEach(function (nombreSensor) {

        const sensor = sensoresPIR[nombreSensor];

        if (!sensor) return;

        const movimientoDetectado =

            tiempoActual - sensor.ultimoMovimiento < tiempoApagado;


        if (movimientoDetectado) {

            zonasIluminacion[nombreSensor].forEach(

                function (nombreLuminaria) {

                    estados[nombreLuminaria] = true;

                }

            );

        }

    });


    // Aplicar estados de iluminacion --------

    Object.keys(estados).forEach(function (nombre) {

        cambiarEstadoLuminaria(

            nombre,

            estados[nombre]

        );

    });

}


// Control del teclado -------------------------

function presionarTecla(evento) {

    const tecla = evento.key.toLowerCase();

    if (tecla in teclas) {

        teclas[tecla] = true;

        evento.preventDefault();

    }

}


function soltarTecla(evento) {

    const tecla = evento.key.toLowerCase();

    if (tecla in teclas) {

        teclas[tecla] = false;

    }

}


// Caminata y recorrido del profesor --------------------

function prepararProfesor(animaciones) {
    const trayecto = THREE.AnimationClip.findByName(animaciones, 'CHR31 · Recorrido por el eje principal');
    const pista = trayecto?.tracks.find(({ name }) => name === `${personaje.name}.position`);
    if (!pista) {
        console.error('No se encontro el recorrido del profesor.');
        return;
    }

    // Los extremos son las posiciones de inicio y fin del recorrido original.
    const puntos = pista.values;
    giroProfesor.copy(personaje.quaternion);
    recorridoProfesor = {
        minX: puntos[0] - margenLateral,
        maxX: puntos[0] + margenLateral,
        minZ: Math.min(puntos[2], puntos[puntos.length - 1]),
        maxZ: Math.max(puntos[2], puntos[puntos.length - 1])
    };

    const clip = THREE.AnimationClip.findByName(animaciones, 'CHR31 · Caminata, mirada al sensor y pausa en el mirador');
    if (!clip) {
        console.error('No se encontro la caminata del profesor.');
        return;
    }

    // Las dos acciones muestrean las mismas pistas del rig. El movimiento del
    // personaje en el pasillo se aplica por separado a su objeto padre.
    const mezclador = new THREE.AnimationMixer(personaje);
    const caminar = mezclador.clipAction(clip).play();
    const clipReposo = new THREE.AnimationClip('CHR31 · Pose de reposo', clip.duration, clip.tracks);
    const reposo = mezclador.clipAction(clipReposo).play();
    caminar.paused = true;
    caminar.time = inicioCiclo;
    caminar.setEffectiveWeight(0);
    reposo.paused = true;
    reposo.time = 12 / fpsBlender;
    animacionProfesor = { mezclador, caminar, reposo, fase: 0 };
    mezclador.update(0);
}

function moverPersonaje(delta) {
    if (!recorridoProfesor) return;

    desplazamientoProfesor.set(
        Number(teclas.d) - Number(teclas.a),
        0,
        Number(teclas.s) - Number(teclas.w)
    ).normalize().multiplyScalar(velocidadMovimiento * delta);

    const posicion = personaje.position;
    const { minX, maxX, minZ, maxZ } = recorridoProfesor;
    desplazamientoProfesor.x = THREE.MathUtils.clamp(posicion.x + desplazamientoProfesor.x, minX, maxX) - posicion.x;
    desplazamientoProfesor.z = THREE.MathUtils.clamp(posicion.z + desplazamientoProfesor.z, minZ, maxZ) - posicion.z;
    const distancia = desplazamientoProfesor.length();

    if (distancia > 0) {
        posicion.add(desplazamientoProfesor);
        const direccion = Math.atan2(desplazamientoProfesor.x, desplazamientoProfesor.z);
        giroProfesor.setFromAxisAngle(ejeVertical, direccion);
        camara.position.add(desplazamientoProfesor);
        controles.target.add(desplazamientoProfesor);
    }
    personaje.quaternion.rotateTowards(giroProfesor, 12 * delta);

    if (animacionProfesor) {
        const { mezclador, caminar, reposo } = animacionProfesor;
        animacionProfesor.fase = (animacionProfesor.fase + distancia / distanciaCiclo) % 1;
        caminar.time = inicioCiclo + animacionProfesor.fase * duracionCiclo;
        const peso = THREE.MathUtils.damp(caminar.weight, distancia > 0 ? 1 : 0, 14, delta);
        caminar.setEffectiveWeight(peso);
        reposo.setEffectiveWeight(1 - peso);
        mezclador.update(0);
    }
}


// Animaciones del área de estudio --------------------

function prepararEstudiantes(clips) {
    for (const { personaje, clips: nombres, inicio, fin } of animacionesEstudiantes) {
        const estudiante = modelo.getObjectByName(`Estudiante_${personaje}_·_desplazamiento`);
        if (!estudiante) continue;

        const desde = Math.fround(inicio / fpsBlender);
        const hasta = Math.fround(fin / fpsBlender);
        const pistas = nombres.flatMap((nombre) => {
            const clip = THREE.AnimationClip.findByName(clips, nombre);
            return clip?.tracks.map((pista) => recortarPistaEstudiante(pista, desde, hasta)) ?? [];
        });
        if (pistas.length === 0) continue;

        // Cada rig usa su propio mezclador porque varios esqueletos comparten nombres de huesos.
        const mezclador = new THREE.AnimationMixer(estudiante);
        mezclador.clipAction(new THREE.AnimationClip(personaje, -1, pistas).optimize()).play();
        mezclador.update(0);
        mezcladoresEstudiantes.push(mezclador);
    }
}

function recortarPistaEstudiante(pista, desde, hasta) {
    const interpolante = pista.createInterpolant();
    const poseInicial = Array.from(interpolante.evaluate(desde));
    const tiempos = [0];
    const valores = [...poseInicial];
    const tamaño = pista.getValueSize();

    for (let i = 0; i < pista.times.length; i++) {
        const tiempo = pista.times[i];
        if (tiempo <= desde || tiempo >= hasta) continue;
        tiempos.push(tiempo - desde);
        valores.push(...pista.values.subarray(i * tamaño, (i + 1) * tamaño));
    }

    // Volver a la pose inicial en unos fotogramas evita un salto al repetir el ciclo.
    const duracion = hasta - desde;
    tiempos.push(duracion, duracion + 0.3);
    valores.push(...interpolante.evaluate(hasta), ...poseInicial);
    const recortada = pista.clone();
    recortada.times = new Float32Array(tiempos);
    recortada.values = new Float32Array(valores);
    return recortada;
}


// Redimensionar escenario ---------------------

function redimensionarEscena() {

    const contenedor = document.getElementById('escena-3d');

    if (!contenedor || !camara || !renderizador) return;

    camara.aspect =

        contenedor.clientWidth / contenedor.clientHeight;

    camara.updateProjectionMatrix();

    renderizador.setSize(

        contenedor.clientWidth,

        contenedor.clientHeight

    );

}


// Animacion del escenario ---------------------

function animar() {

    requestAnimationFrame(animar);

    const delta = Math.min(reloj.getDelta(), 0.05);

    moverPersonaje(delta);

    for (const mezclador of mezcladoresEstudiantes) {
        mezclador.update(delta);
    }

    actualizarIluminacion();

    if (controles) {

        controles.update();

    }

    renderizador.render(

        escena,

        camara

    );

}


// Iniciar aplicacion ---------------------------

iniciarEscena();
