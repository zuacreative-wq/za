#define _GNU_SOURCE
#include <errno.h>
#include <fcntl.h>
#include <jni.h>
#include <signal.h>
#include <stdlib.h>
#include <string.h>
#include <sys/ioctl.h>
#include <sys/wait.h>
#include <termios.h>
#include <unistd.h>
#include <android/log.h>

#define LOG_TAG "INFIN8_PTY"
#define LOGE(...) __android_log_print(ANDROID_LOG_ERROR, LOG_TAG, __VA_ARGS__)

static char **to_string_array(JNIEnv *env, jobjectArray jarr) {
    jsize len = (*env)->GetArrayLength(env, jarr);
    char **arr = (char **)calloc((size_t)len + 1, sizeof(char *));
    if (!arr) return NULL;
    for (jsize i = 0; i < len; i++) {
        jstring js = (jstring)(*env)->GetObjectArrayElement(env, jarr, i);
        if (!js) continue;
        const char *utf = (*env)->GetStringUTFChars(env, js, NULL);
        arr[i] = utf ? strdup(utf) : NULL;
        if (utf) (*env)->ReleaseStringUTFChars(env, js, utf);
        (*env)->DeleteLocalRef(env, js);
    }
    return arr;
}

static void free_string_array(char **arr) {
    if (!arr) return;
    for (size_t i = 0; arr[i] != NULL; i++) {
        free(arr[i]);
    }
    free(arr);
}

JNIEXPORT jintArray JNICALL
Java_com_infin8_termux_core_PtyProcess_createSubprocess(
    JNIEnv *env,
    jobject thiz,
    jstring jcmd,
    jstring jcwd,
    jobjectArray jargs,
    jobjectArray jenv,
    jint rows,
    jint cols
) {
    (void)thiz;
    const char *cmd = (*env)->GetStringUTFChars(env, jcmd, NULL);
    const char *cwd = (*env)->GetStringUTFChars(env, jcwd, NULL);
    char **argv = to_string_array(env, jargs);
    char **envp = to_string_array(env, jenv);

    int ptm = open("/dev/ptmx", O_RDWR | O_CLOEXEC);
    if (ptm < 0) {
        LOGE("open(/dev/ptmx) failed: %s", strerror(errno));
        (*env)->ReleaseStringUTFChars(env, jcmd, cmd);
        (*env)->ReleaseStringUTFChars(env, jcwd, cwd);
        free_string_array(argv);
        free_string_array(envp);
        return NULL;
    }

    char pts_name[128];
    if (grantpt(ptm) != 0 || unlockpt(ptm) != 0 || ptsname_r(ptm, pts_name, sizeof(pts_name)) != 0) {
        LOGE("pty setup failed: %s", strerror(errno));
        close(ptm);
        (*env)->ReleaseStringUTFChars(env, jcmd, cmd);
        (*env)->ReleaseStringUTFChars(env, jcwd, cwd);
        free_string_array(argv);
        free_string_array(envp);
        return NULL;
    }

    struct winsize ws = {0};
    ws.ws_row = (unsigned short)(rows > 0 ? rows : 24);
    ws.ws_col = (unsigned short)(cols > 0 ? cols : 80);
    ioctl(ptm, TIOCSWINSZ, &ws);

    pid_t pid = fork();
    if (pid < 0) {
        LOGE("fork() failed: %s", strerror(errno));
        close(ptm);
        (*env)->ReleaseStringUTFChars(env, jcmd, cmd);
        (*env)->ReleaseStringUTFChars(env, jcwd, cwd);
        free_string_array(argv);
        free_string_array(envp);
        return NULL;
    }

    if (pid == 0) {
        sigset_t signals;
        sigfillset(&signals);
        sigprocmask(SIG_UNBLOCK, &signals, NULL);

        close(ptm);
        setsid();

        int pts = open(pts_name, O_RDWR);
        if (pts < 0) _exit(126);
        ioctl(pts, TIOCSCTTY, 0);

        // Configure canonical interactive terminal discipline with shell-managed echo.
        // The UI MUST NOT blindly add local echo on top of this, otherwise input duplicates.
        struct termios tios;
        if (tcgetattr(pts, &tios) == 0) {
            tios.c_iflag |= (IUTF8 | ICRNL);
            tios.c_iflag &= ~(IXON | IXOFF | IGNCR);
            tios.c_oflag |= (OPOST | ONLCR);
            tios.c_lflag |= (ISIG | ICANON | ECHO | ECHOE | ECHOK | IEXTEN);
            tios.c_cc[VERASE] = 0x7f; // DEL matches standard terminal backspace
            tios.c_cc[VMIN] = 1;
            tios.c_cc[VTIME] = 0;
            tcsetattr(pts, TCSANOW, &tios);
        }

        // Apply initial winsize on the slave descriptor too for full compatibility.
        ioctl(pts, TIOCSWINSZ, &ws);

        dup2(pts, STDIN_FILENO);
        dup2(pts, STDOUT_FILENO);
        dup2(pts, STDERR_FILENO);
        if (pts > STDERR_FILENO) close(pts);

        if (cwd && cwd[0] != '\0') {
            (void)chdir(cwd);
        }

        execve(cmd, argv, envp);
        const char *msg = "infin8: execve failed for resolved shell executable\n";
        (void)write(STDERR_FILENO, msg, strlen(msg));
        _exit(127);
    }

    (*env)->ReleaseStringUTFChars(env, jcmd, cmd);
    (*env)->ReleaseStringUTFChars(env, jcwd, cwd);
    free_string_array(argv);
    free_string_array(envp);

    jintArray result = (*env)->NewIntArray(env, 2);
    jint pair[2] = { ptm, (jint)pid };
    (*env)->SetIntArrayRegion(env, result, 0, 2, pair);
    return result;
}

JNIEXPORT void JNICALL
Java_com_infin8_termux_core_PtyProcess_setPtyWindowSize(
    JNIEnv *env,
    jobject thiz,
    jint fd,
    jint pid,
    jint rows,
    jint cols
) {
    (void)env;
    (void)thiz;
    if (fd < 0) return;
    struct winsize ws = {0};
    ws.ws_row = (unsigned short)(rows > 0 ? rows : 24);
    ws.ws_col = (unsigned short)(cols > 0 ? cols : 80);
    if (ioctl(fd, TIOCSWINSZ, &ws) == 0 && pid > 0) {
        // Ensure foreground process group receives SIGWINCH on resize.
        kill(-pid, SIGWINCH);
    }
}

JNIEXPORT jboolean JNICALL
Java_com_infin8_termux_core_PtyProcess_isEchoEnabled(
    JNIEnv *env,
    jobject thiz,
    jint fd
) {
    (void)env;
    (void)thiz;
    if (fd < 0) return JNI_TRUE;
    struct termios tios;
    if (tcgetattr(fd, &tios) != 0) return JNI_TRUE;
    return (tios.c_lflag & ECHO) != 0 ? JNI_TRUE : JNI_FALSE;
}

JNIEXPORT jint JNICALL
Java_com_infin8_termux_core_PtyProcess_waitFor(
    JNIEnv *env,
    jobject thiz,
    jint pid
) {
    (void)env;
    (void)thiz;
    int status = 0;
    while (waitpid(pid, &status, 0) < 0) {
        if (errno != EINTR) return -1;
    }
    if (WIFEXITED(status)) return WEXITSTATUS(status);
    if (WIFSIGNALED(status)) return 128 + WTERMSIG(status);
    return -1;
}

JNIEXPORT void JNICALL
Java_com_infin8_termux_core_PtyProcess_killProcessGroup(
    JNIEnv *env,
    jobject thiz,
    jint pid,
    jint sig
) {
    (void)env;
    (void)thiz;
    if (pid > 0) {
        kill(-pid, sig);
        kill(pid, sig);
    }
}

JNIEXPORT void JNICALL
Java_com_infin8_termux_core_PtyProcess_closeFd(
    JNIEnv *env,
    jobject thiz,
    jint fd
) {
    (void)env;
    (void)thiz;
    if (fd >= 0) close(fd);
}
