# 🕵️ SmartCart Scraper - Proof of Concept

> Testing de viabilidad técnica para extraer precios de supermercados chilenos

## 🎯 ¿Qué es esto?

Kit de testing para validar si podemos extraer datos de supermercados chilenos (Jumbo, Líder, Tottus, Unimarc) para el proyecto **SmartCart** - una app que optimiza tu lista de compras comparando precios.

## 📦 Instalación

### Requisitos previos:
- Node.js 18+ ([Descargar aquí](https://nodejs.org/))
- npm (viene con Node.js)

### Setup:

```bash
# 1. Navega a la carpeta del proyecto
cd smartcart-scraper-poc

# 2. Instala dependencias
npm install

# Esto instalará:
# - Puppeteer (navegador headless)
# - Puppeteer Stealth (evasión de detección)
# - Otras utilidades
```

## 🚀 Uso

### Test #1: Scraper Básico (Sin Puppeteer)

Prueba simple sin navegador, solo HTTP requests:

```bash
node supermarket-scraper-test.js
```

**Qué hace:**
- ✅ Verifica accesibilidad de sitios
- ✅ Analiza headers de seguridad
- ✅ Detecta protecciones anti-bot
- ✅ Intenta extraer datos con regex simple

**Tiempo:** ~30 segundos

---

### Test #2: Scraper Avanzado (Con Puppeteer)

⚠️ **Este es el test importante**

```bash
node advanced-scraper.js
```

**Qué hace:**
- 🌐 Abre navegador headless (invisible)
- 🕵️ Navega a Jumbo, Líder y Tottus
- 📸 Toma screenshots (para debugging)
- 📊 Extrae productos reales con precios
- 🛡️ Analiza seguridad de cada sitio
- 📋 Genera reporte completo

**Tiempo:** ~2-3 minutos

**Archivos generados:**
- `jumbo-screenshot.png`
- `lider-screenshot.png`
- `tottus-screenshot.png`

---

## 📊 Resultados Esperados

### ✅ **Caso de éxito:**

```
╔═══════════════════════════════════════════════════════════╗
║                 📋 REPORTE FINAL                         ║
╚═══════════════════════════════════════════════════════════╝

✓ Scrapers exitosos: 3/3

  Jumbo: 10 productos extraídos ✓
  Líder: 10 productos extraídos ✓
  Tottus: 10 productos extraídos ✓

💡 Conclusión:
  ✓ ¡ES VIABLE! Podemos extraer datos de supermercados chilenos
  ✓ El proyecto SmartCart es técnicamente factible
```

### ⚠️ **Caso de protección detectada:**

```
  Jumbo: Falló ✗
    Detectado: Cloudflare Challenge
    Detectado: reCAPTCHA

  ⚠ Necesitaremos estrategias más avanzadas
```

---

## 🛠️ Troubleshooting

### Problema: "Error: Failed to launch the browser process"

**Solución (Linux):**
```bash
sudo apt-get install -y \
  libgbm-dev \
  libnss3 \
  libxss1 \
  libasound2
```

**Solución (Mac):**
```bash
# Puppeteer debería funcionar out-of-the-box
# Si hay problemas, reinstala:
npm rebuild puppeteer
```

### Problema: "ECONNREFUSED" o "getaddrinfo EAI_AGAIN"

**Causa:** Sin conexión a internet o DNS bloqueado

**Solución:**
1. Verifica tu conexión
2. Prueba con otro DNS (8.8.8.8)
3. Desactiva VPN si tienes

### Problema: Scraper muy lento

**Solución:** Edita `advanced-scraper.js`:

```javascript
// Cambiar de:
headless: true

// A:
headless: false  // Ver el navegador en acción
```

---

## 📁 Estructura de Archivos

```
smartcart-scraper-poc/
├── supermarket-scraper-test.js   # Test básico (HTTP only)
├── advanced-scraper.js            # Test avanzado (Puppeteer)
├── SCRAPING-GUIDE.md              # Guía técnica completa
├── package.json                   # Dependencias
├── README.md                      # Este archivo
└── screenshots/                   # Screenshots generados
    ├── jumbo-screenshot.png
    ├── lider-screenshot.png
    └── tottus-screenshot.png
```

---

## 🎓 Documentación Adicional

### `SCRAPING-GUIDE.md`

Documento técnico completo con:
- ✅ Endpoints de API reales
- ✅ Estructuras de datos
- ✅ Técnicas de evasión avanzadas
- ✅ Arquitectura de sistema completo
- ✅ Schema de base de datos
- ✅ Estrategias de escalamiento

**Léelo aquí:** [SCRAPING-GUIDE.md](./SCRAPING-GUIDE.md)

---

## 🚀 Próximos Pasos

Si el test es exitoso (2-3 supermercados funcionan):

### 1. **Setup Base de Datos**
```bash
# Instalar PostgreSQL
brew install postgresql  # Mac
# o
sudo apt install postgresql  # Linux

# Crear database
createdb smartcart
```

### 2. **Implementar Normalización**

Usar Claude API para normalizar nombres:

```javascript
// "Leche Soprole 1L" (Jumbo)
// "SOPROLE LECHE ENTERA 1000ML" (Líder)
// →
// "Leche Soprole Entera 1L" (Canónico)
```

### 3. **Crear Queue System**

```bash
npm install bull redis
```

### 4. **Build MVP App**

```bash
npx create-expo-app smartcart-app
```

---

## 💡 Ideas para Testing

### Test A: Productos Comunes

Crea lista con productos que todos compramos:
```
- Leche
- Pan
- Huevos
- Arroz
- Pollo
```

### Test B: Ahorro Real

Compara precios manualmente vs lo que el scraper encuentra:
```
Producto: Leche Soprole 1L

Manual:
- Jumbo: $1.290
- Líder: $1.390
- Tottus: $1.190 ← Más barato

Scraper:
- ¿Encuentra lo mismo?
- ¿Cuál recomienda?
```

---

## 🤝 Contribuir / Feedback

Este es un Proof of Concept. Si encuentras bugs o mejoras:

1. Revisa los screenshots generados
2. Mira el output en consola
3. Comparte resultados

**Preguntas clave:**
- ✅ ¿Funcionó el scraper?
- ✅ ¿Cuántos supermercados exitosos?
- ✅ ¿Qué protecciones detectó?
- ✅ ¿Los precios son correctos?

---

## ⚖️ Nota Legal

Este código es **solo para fines educativos y de investigación**.

**Mejores prácticas:**
- ✅ Respetar `robots.txt`
- ✅ Rate limiting educado (1 req/2-3 segundos)
- ✅ Identificarse en User-Agent
- ✅ No sobrecargar servidores
- ✅ Eventualmente buscar partnerships oficiales

---

## 🎯 Objetivo Final

**Validar:**
1. ¿Es técnicamente viable? → Este PoC responde esto
2. ¿Los usuarios lo usarían? → Next step: encuesta/landing
3. ¿Podemos monetizar? → Freemium model ($2.990/mes)

**Si las 3 respuestas son SÍ:**
→ Build SmartCart completo 🚀

---

## 📞 Soporte

**¿Dudas?** Abre un issue o contacta.

**¿Funcionó?** ¡Comparte los resultados! 🎉

---

**Hecho con ❤️ para revolucionar las compras en Chile** 🇨🇱
