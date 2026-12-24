#ifndef GAMEOVERLOSEWIDGET_H
#define GAMEOVERLOSEWIDGET_H

#include <QWidget>

namespace Ui {
class gameoverlosewidget;
}

class GameOverLoseWidget : public QWidget
{
    Q_OBJECT
    friend class InitialMenu;
public:
    explicit GameOverLoseWidget(QWidget *parent = nullptr);
    ~GameOverLoseWidget();
    void BackToInitialMenu();

private:
    Ui::gameoverlosewidget *ui;
};

#endif
