import { analyzeRepository } from '../src/analysis.ts'
import { emptyConfig } from '../src/model.ts'
import { aspects, fixtureCases, fixtureRepo, readExpected, writeExpected } from './fixtures.ts'

for (const name of fixtureCases()) {
  const { model } = analyzeRepository(fixtureRepo(name), emptyConfig)
  const files = aspects.reduce(
    (files, aspect) => (aspect.stated(files) ? aspect.check.update(files, model) : files),
    readExpected(name)
  )
  for (const path of writeExpected(name, files)) console.log(`updated ${path}`)
}
