# 0044. Dependencias sin PR automáticas

- **Estado:** Aceptada
- **Fecha:** 2026-12-25
- **Fuente:** petición de Adrian. Sustituye, solo en lo que toca a Dependabot, a la [ADR-0027](0027-pipeline-ci-cd.md).

## Contexto

Dependabot abría PRs cada semana y nadie las fusionaba: el 25 de diciembre había 12 abiertas, cada una con sus correos. Como
`main` exige que la rama esté al día, fusionarlas obliga a repetir el CI de una en una.

Además, el escaneo de la imagen falla desde que se conoce CVE-2026-59282 (`spring-beans` 6.2.19), así que ninguna PR puede entrar.
La corrección libre es Spring 7.0.9, que pide Spring Boot 4; la 6.2.20 es solo para clientes con soporte de pago.

## Decisión

- **Las PRs semanales de versiones se apagan** con `open-pull-requests-limit: 0` en los seis ecosistemas. No se borra el fichero:
  sus exclusiones guardan lo que ya se sabe que rompe (por ejemplo, Tempo).
- **Las dependencias se suben a mano**, juntas en una sola PR, cuando el escaneo falle o antes de un release.
- **CVE-2026-59282 se acepta hasta el 2027-03-31** en `.trivyignore`. El fallo necesita que un usuario envíe rutas de propiedades
  que Spring enlace a un objeto. El bot no tiene capa web de Spring: sus servidores HTTP son los del JDK y Spring solo enlaza la
  configuración propia. Es una conclusión por lectura del código, no una prueba de ataque.

## Consecuencias

- Nadie avisa de una versión nueva. Una vulnerabilidad HIGH o CRITICAL corregible sigue bloqueando el CI, pero solo se ve cuando
  el CI se ejecuta.
- Las PRs de seguridad de Dependabot no dependen de este fichero: se apagan en los ajustes del repositorio.
- Antes del 2027-03-31 hay que decidir la migración a Spring Boot 4 o renovar la excepción con motivo. Si el bot incorpora una
  capa web de Spring, la excepción deja de valer.
