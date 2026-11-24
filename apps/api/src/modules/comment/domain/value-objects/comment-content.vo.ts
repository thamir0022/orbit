import { RichTextContent } from '@/shared/domain/rich-text/rich-text-content'
import type { CommentContentDocument } from '../interfaces/comment-content.interface'
import { CommentDomainException } from '../exceptions/comment-domain.exception'

export class CommentContent extends RichTextContent {
  protected static readonly subject = 'Comment'

  static create(value: CommentContentDocument): CommentContent {
    return new CommentContent(this.parse(value, false))
  }

  protected static invalid(message: string): CommentDomainException {
    return new CommentDomainException('COMMENT_CONTENT_INVALID', message)
  }
}
