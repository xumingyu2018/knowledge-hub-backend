import { PartialType, OmitType } from '@nestjs/mapped-types';
import { IsOptional, IsString } from 'class-validator';
import { CreateDocumentDto } from './create-document.dto';

/** 更新文档（字段均可选） */
export class UpdateDocumentDto extends PartialType(
  // OmitType 复制 CreateDocumentDto 并排除 createBy 字段
  OmitType(CreateDocumentDto, ['createBy'] as const),
) {
  /** 更新人 ID */
  @IsOptional()
  @IsString()
  updateBy?: string;
}
