import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models

import associacao.models


class Migration(migrations.Migration):

    dependencies = [
        ("associacao", "0001_initial"),
    ]

    operations = [
        migrations.RenameModel(
            old_name="PerfilArtesao",
            new_name="PerfilMembro",
        ),
        migrations.RenameField(
            model_name="produto",
            old_name="artesao",
            new_name="produtor",
        ),
        migrations.AlterField(
            model_name="perfilmembro",
            name="user",
            field=models.OneToOneField(
                on_delete=django.db.models.deletion.CASCADE,
                related_name="perfil_membro",
                to=settings.AUTH_USER_MODEL,
            ),
        ),
        migrations.AlterField(
            model_name="produto",
            name="produtor",
            field=models.ForeignKey(
                on_delete=django.db.models.deletion.CASCADE,
                related_name="produtos",
                to="associacao.perfilmembro",
            ),
        ),
        migrations.AlterField(
            model_name="perfilmembro",
            name="role",
            field=models.CharField(
                choices=[
                    ("ADMIN", "Administrador"),
                    ("GESTOR", "Gestor"),
                    ("PRODUTOR", "Produtor"),
                    ("APRENDIZ", "Aprendiz"),
                ],
                default="APRENDIZ",
                max_length=20,
            ),
        ),
        migrations.AddField(
            model_name="perfilmembro",
            name="ativo",
            field=models.BooleanField(default=True),
        ),
        migrations.AlterField(
            model_name="produto",
            name="imagem",
            field=models.ImageField(
                blank=True,
                upload_to="produtos/",
                validators=[associacao.models.validar_tamanho_imagem],
            ),
        ),
        migrations.AddField(
            model_name="evento",
            name="imagem",
            field=models.ImageField(
                blank=True,
                upload_to="eventos/",
                validators=[associacao.models.validar_tamanho_imagem],
            ),
        ),
    ]
