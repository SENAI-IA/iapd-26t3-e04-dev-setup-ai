// Mapa ação do catálogo → handler. O tipo Record obriga a existir um handler por ação.
import type { ActionType } from '../../../../shared/catalog';
import { dockerComposeUp } from './docker';
import { envCreateFromExample, envUpdateValues } from './env';
import { mavenInstallSettings, mavenPurgeArtifact } from './maven';
import { ideCreateRunConfig, ideSetProjectJdk, manual, mavenBuild } from './ide';
import { sdkmanInstall, sdkmanSetDefault } from './sdkman';
import { aptInstall, aptUpdate, dockerAddUserToGroup, serviceStart, serviceStop } from './system';
import type { ActionHandler } from './types';
import { wildflyDownload } from './wildfly';

export const ACTION_HANDLERS: Record<ActionType, ActionHandler> = {
  'sdkman.install': sdkmanInstall,
  'sdkman.setDefault': sdkmanSetDefault,
  'apt.update': aptUpdate,
  'apt.install': aptInstall,
  'service.start': serviceStart,
  'service.stop': serviceStop,
  'docker.addUserToGroup': dockerAddUserToGroup,
  'docker.composeUp': dockerComposeUp,
  'wildfly.download': wildflyDownload,
  'env.createFromExample': envCreateFromExample,
  'env.updateValues': envUpdateValues,
  'maven.installSettings': mavenInstallSettings,
  'maven.purgeArtifact': mavenPurgeArtifact,
  'maven.build': mavenBuild,
  'ide.setProjectJdk': ideSetProjectJdk,
  'ide.createRunConfig': ideCreateRunConfig,
  manual,
};

export type { ExecContext } from './types';
