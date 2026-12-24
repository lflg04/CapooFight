#include "bgmmusic.h"
#include <QFileInfo>
#include <QUrl>

QMediaPlayer* BgmMusic::player = nullptr;
#if QT_VERSION >= QT_VERSION_CHECK(6, 0, 0)
QAudioOutput* BgmMusic::audioOutput = nullptr;
#endif
bool BgmMusic::m_muted = false;

void BgmMusic::init(const QString &path)
{
    if (!QFileInfo::exists(path))
        return;

    player = new QMediaPlayer;

#if QT_VERSION >= QT_VERSION_CHECK(6, 0, 0)
    audioOutput = new QAudioOutput;
    player->setAudioOutput(audioOutput);
    player->setSource(QUrl::fromLocalFile(QFileInfo(path).absoluteFilePath()));
    audioOutput->setVolume(0.5);
#else
    player->setMedia(QUrl::fromLocalFile(QFileInfo(path).absoluteFilePath()));
    player->setVolume(50);
#endif

    player->play();

    QObject::connect(player, &QMediaPlayer::mediaStatusChanged, [](QMediaPlayer::MediaStatus status) {
        if (status == QMediaPlayer::EndOfMedia) {
            player->play();
        }
    });
}

void BgmMusic::setMuted(bool muted)
{
    m_muted = muted;
    if (player) {
#if QT_VERSION >= QT_VERSION_CHECK(6, 0, 0)
        if (audioOutput)
            audioOutput->setMuted(muted);
#else
        player->setMuted(muted);
#endif
    }
}

bool BgmMusic::isMuted()
{
    return m_muted;
}

void BgmMusic::updateButtonText(QPushButton *btn)
{
    if (!btn) return;
    btn->setText(m_muted ? "Unmute" : "Mute");
}
