module.exports = {
  testEnvironment: "jsdom",
  moduleNameMapper: {
    "^~(.*)$": "<rootDir>/src/$1"
  },
  transform: {
    "^.+\\.tsx?$": [
      "ts-jest",
      {
        tsconfig: {
          module: "CommonJS",
          verbatimModuleSyntax: false
        }
      }
    ]
  }
}
