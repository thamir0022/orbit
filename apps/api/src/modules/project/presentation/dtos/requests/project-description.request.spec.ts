import { BadRequestException, ValidationPipe } from '@nestjs/common'
import { CreateProjectRequest } from './create-project.request'
import { UpdateProjectRequest } from './update-project.request'

describe.each([CreateProjectRequest, UpdateProjectRequest])(
  '%p description validation',
  (metatype) => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    })
    const validate = (body: object) =>
      pipe.transform({ name: 'Orbit', ...body }, { type: 'body', metatype })

    it('accepts a Tiptap document', async () => {
      const descriptionContent = {
        type: 'doc',
        content: [{ type: 'paragraph' }],
      }
      await expect(validate({ descriptionContent })).resolves.toMatchObject({
        descriptionContent,
      })
    })

    it.each([{ description: 'text' }, { descriptionContent: 'text' }])(
      'rejects a plain-text description %p',
      async (body) => {
        await expect(validate(body)).rejects.toBeInstanceOf(BadRequestException)
      }
    )
  }
)
