import com.cloudbees.plugins.credentials.CredentialsScope
import com.cloudbees.plugins.credentials.SystemCredentialsProvider
import com.cloudbees.plugins.credentials.domains.Domain
import com.cloudbees.plugins.credentials.impl.UsernamePasswordCredentialsImpl
import hudson.model.ParametersDefinitionProperty
import hudson.model.StringParameterDefinition
import hudson.plugins.git.BranchSpec
import hudson.plugins.git.GitSCM
import hudson.plugins.git.UserRemoteConfig
import hudson.security.FullControlOnceLoggedInAuthorizationStrategy
import hudson.security.HudsonPrivateSecurityRealm
import jenkins.model.Jenkins
import org.jenkinsci.plugins.workflow.cps.CpsScmFlowDefinition
import org.jenkinsci.plugins.workflow.job.WorkflowJob

def jenkins = Jenkins.get()
def password = System.getenv('LAB_JENKINS_PASSWORD')
def source = System.getenv('LAB_REPO_URL')
def revision = System.getenv('LAB_REPO_REF')
def token = System.getenv('LAB_REPO_TOKEN')
if (!password || !source || !revision) { throw new IllegalStateException('Faltan variables de configuración del laboratorio.') }

def security = new HudsonPrivateSecurityRealm(false)
security.createAccount('laboratorio', password)
jenkins.setSecurityRealm(security)
def auth = new FullControlOnceLoggedInAuthorizationStrategy()
auth.setAllowAnonymousRead(false)
jenkins.setAuthorizationStrategy(auth)
jenkins.setLabelString('docker')
jenkins.setNumExecutors(1)

def credentialId = null
if (token) {
    def credential = new UsernamePasswordCredentialsImpl(
        CredentialsScope.GLOBAL, 'u3-scm', 'Lectura del repositorio U3', 'x-access-token', token)
    SystemCredentialsProvider.getInstance().getStore().addCredentials(Domain.global(), credential)
    credentialId = credential.id
}

def checkout = new GitSCM(
    [new UserRemoteConfig(source, null, null, credentialId)],
    [new BranchSpec(revision)], null, null, [])
def definition = new CpsScmFlowDefinition(checkout, 'Jenkinsfile')
definition.setLightweight(false)
def job = jenkins.createProject(WorkflowJob, 'catalogo-u3')
job.setDescription('Despliegue local del catálogo validado en GitHub Actions.')
job.setDefinition(definition)
job.addProperty(new ParametersDefinitionProperty(new StringParameterDefinition('SHA_VALIDADO', '', 'SHA validado por Actions.')))
job.save()
jenkins.save()
