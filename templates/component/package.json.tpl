{
  "name": "@kuameh/gridworks-__name__",
  "version": "0.0.0",
  "description": "__Title__ for Gridworks.",
  "license": "MIT",
  "author": "Kuameh",
  "repository": {
    "type": "git",
    "url": "git+https://github.com/Kuameh/gridworks.git",
    "directory": "packages/__name__"
  },
  "homepage": "https://kuameh.github.io/gridworks/",
  "bugs": "https://github.com/Kuameh/gridworks/issues",
  "type": "module",
  "sideEffects": false,
  "files": ["dist", "README.md", "LICENSE"],
  "exports": {
    ".": {
      "@kuameh/source": "./src/index.ts",
      "types": "./dist/index.d.ts",
      "import": "./dist/index.js",
      "default": "./dist/index.js"
    },
    "./package.json": "./package.json"
  },
  "main": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "scripts": {
    "build": "tsup",
    "typecheck": "tsc --noEmit -p tsconfig.json"
  },
  "publishConfig": {
    "registry": "https://npm.pkg.github.com",
    "access": "public",
    "exports": {
      ".": {
        "types": "./dist/index.d.ts",
        "import": "./dist/index.js",
        "default": "./dist/index.js"
      },
      "./package.json": "./package.json"
    }
  },
  "dependencies": {
    "@kuameh/gridworks-core": "workspace:*",
    "@kuameh/gridworks-react": "workspace:*"
  },
  "peerDependencies": {
    "react": "^19.0.0",
    "react-dom": "^19.0.0"
  },
  "devDependencies": {
    "@testing-library/react": "16.3.3",
    "@types/react": "19.3.3",
    "@types/react-dom": "19.3.0",
    "axe-core": "4.14.1",
    "react": "19.3.1",
    "react-dom": "19.3.1",
    "tsup": "9.0.0",
    "typescript": "5.9.3"
  }
}
