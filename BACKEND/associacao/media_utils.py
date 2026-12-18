from __future__ import annotations

import base64
from io import BytesIO
import uuid

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from PIL import Image

MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024

ALLOWED_MIME_TO_EXT = {
    "JPEG": "jpg",
    "PNG": "png",
    "WEBP": "webp",
}


def decode_base64_image(data_url: str, prefix: str = "img") -> ContentFile:
    """
    Decodifica uma Data URL ('data:image/...;base64,...'), valida integridade real
    via Pillow e limite de 5 MB, e retorna um ContentFile seguro para ImageField.
    """
    if not data_url or not data_url.startswith("data:image/"):
        raise ValidationError("Formato de Data URL de imagem inválido.")

    header, sep, b64_payload = data_url.partition(",")
    if not sep or ";base64" not in header:
        raise ValidationError("Cabeçalho base64 inválido na imagem.")

    try:
        raw_bytes = base64.b64decode(b64_payload, validate=False)
    except Exception as exc:  # noqa: BLE001
        raise ValidationError("Não foi possível decodificar os bytes da imagem.") from exc

    if len(raw_bytes) == 0:
        raise ValidationError("Arquivo de imagem vazio.")
    if len(raw_bytes) > MAX_IMAGE_UPLOAD_BYTES:
        raise ValidationError("A imagem não pode ter mais de 5 MB.")

    try:
        with Image.open(BytesIO(raw_bytes)) as img:
            img_format = (img.format or "").upper()
            img.verify()
    except Exception as exc:  # noqa: BLE001
        raise ValidationError("O arquivo enviado não é uma imagem válida.") from exc

    if img_format not in ALLOWED_MIME_TO_EXT:
        raise ValidationError("Formato de imagem não suportado. Use JPG, PNG ou WebP.")

    ext = ALLOWED_MIME_TO_EXT[img_format]
    filename = f"{prefix}_{uuid.uuid4().hex[:16]}.{ext}"
    return ContentFile(raw_bytes, name=filename)


def persist_data_url_in_storage(data_url: str, subfolder: str = "galeria", request=None) -> str:
    """
    Converte Data URL em arquivo real dentro de MEDIA_ROOT/<subfolder>/ e devolve a URL pública,
    evitando armazenar megabytes de Base64 em colunas JSON ou no localStorage do navegador.
    """
    content_file = decode_base64_image(data_url, prefix=subfolder)
    saved_rel_path = default_storage.save(f"{subfolder}/{content_file.name}", content_file)
    media_url = f"{settings.MEDIA_URL.rstrip('/')}/{saved_rel_path.lstrip('/')}"
    if request is not None:
        return request.build_absolute_uri(media_url)
    return media_url
